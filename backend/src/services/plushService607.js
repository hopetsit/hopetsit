/**
 * 607 (PAM, 02/10/2026) — MINI-PELUCHES de la PawMap : tirage, liste, capture.
 *
 * Règles (décision de Daniel du 02/10, PROCHAIN_BUILD_607.md § 7 B) :
 *   · tirage QUOTIDIEN par ville ACTIVE = au moins un utilisateur réel avec
 *     une position ces 30 derniers jours (comptes +test, sonde et adresses
 *     internes exclus) ;
 *   · 3 à 5 peluches par ville, posées sur des parcs à chiens PUBLICS
 *     d'OpenStreetMap déjà en base (MapPOI `park`, source `seed`) — jamais
 *     sur une route ni chez quelqu'un ; les « espaces de déjection » sont
 *     écartés ;
 *   · visibles SEULEMENT si l'appelant a une Balade en cours CÔTÉ SERVEUR
 *     (session du direct en mémoire) ; sinon liste vide ;
 *   · capture à moins de 30 m, Balade en cours, vitesse < 25 km/h entre deux
 *     positions, 1 capture par personne et par jour, 1 capture par peluche ;
 *   · récompense : +20 PawPoints par le service existant. Jamais d'argent.
 *
 * Le tirage est PARESSEUX : fait à la première demande du jour d'une ville
 * (aucune tâche planifiée à surveiller), idempotent (index unique
 * { ville, jour, emplacement }) — deux serveurs ne posent jamais 10 peluches.
 */
const PawPlush = require('../models/PawPlush');
const { PLUSH_TYPES, PawPlushBonus } = require('../models/PawPlush');
const MapPOI = require('../models/MapPOI');
const logger = require('../utils/logger');

// Barème (BOB / Daniel, 02/10) — exporté pour le catalogue PawPoints (ZOE).
// 607b — l'ancien index unique (jour, personne) comptait aussi les copies des
// comptes de test : on le retire une fois, le nouveau (sans les copies) est
// créé par Mongoose.
let _indexFixed = false;
async function fixIndexesOnce() {
  if (_indexFixed) return;
  _indexFixed = true;
  try {
    const idx = await PawPlush.collection.indexes();
    // 611 — « 1 par jour » → « 2 par jour » : l'unicité (jour, personne)
    // devient (jour, personne, rang de capture 1|2). Les captures d'avant
    // n'ont pas de rang : elles comptent pour 1 (comptage), sans conflit.
    if (idx.some((i) => i.name === 'day_person_unique_607b')) {
      await PawPlush.collection.dropIndex('day_person_unique_607b');
      logger.info('[plush] index « 1 par jour » retiré (611 : 2 par jour)');
    }
    if (idx.some((i) => i.name === 'day_1_caughtByPerson_1')) {
      await PawPlush.collection.dropIndex('day_1_caughtByPerson_1');
      logger.info('[plush] ancien index (jour, personne) retiré');
    }
    await PawPlush.createIndexes();
  } catch (e) {
    logger.warn(`[plush] index : ${e.message}`);
  }
  // 607 — tirages « par libellé » (Paris + Parigi…) encore libres : retirés
  // une fois, la zone de grille refait le tirage. Les peluches DÉJÀ
  // attrapées restent dans les collections.
  try {
    const r = await PawPlush.deleteMany({
      cityKey: { $not: /^(z:|test:)/ },
      caughtByPerson: null,
      testCopy: { $ne: true },
    });
    if (r && r.deletedCount) logger.info(`[plush] ${r.deletedCount} peluche(s) d'anciens tirages par ville retirée(s)`);
  } catch (e) {
    logger.warn(`[plush] nettoyage anciens tirages : ${e.message}`);
  }
}

const REWARD_POINTS = 20;              // chaque peluche (2 par jour depuis le 611)
// 611 (Daniel, vocal de Cam 04/10) — 2 captures par personne et par jour.
const DAILY_MAX = 2;
const GOLDEN_POINTS = 200;             // peluche dorée (2 par ville et par semaine depuis le 28/11, voir GOLDEN_PER_WEEK)
// Mémoire du lieu de la dernière dorée (voir ensureDraw). ZOE 28/11 : 13 et non 10 — deux dorées qui se suivent
// peuvent être séparées de 11 jours (mardi → samedi de la semaine d'après, 0,5 % des cas mesurés) ; à 10 jours la
// précédente était déjà effacée et son lieu pouvait resservir.
const GOLDEN_KEEP_DAYS = 13;
const GOLDEN_BOOST_HOURS = 24;         // + 24 h de PawBoost offert
const COLLECTOR_POINTS = 500;          // les 5 types réunis, une seule fois + badge
const STREAK_DAYS = 7;                 // 7 jours de suite avec une capture…
const STREAK_POINTS = 200;             // … = +200 (à chaque série de 7)
const CATCH_RADIUS_M = 30;
// 611 (PAM) — tolérance GPS : l'app 611 envoie la précision du point ; on
// l'ajoute au rayon, plafonnée à 20 m (vidéo d'Alhama : « on est à 3 m »).
const ACCURACY_BONUS_MAX_M = 20;
// 611 (PAM) — balade à deux : une peluche ORDINAIRE s'attrape une fois par
// personne (copie à son nom) ; la DORÉE reste à la première. Toujours une
// capture par personne et par jour (index unique day+person).
const SHARED_CATCH_611 = true;
const VIEW_RADIUS_M = 5000;
const MAX_SPEED_KMH = 25;
const ACTIVE_DAYS = 30;
const PARK_RADIUS_KM = 5; // parcs retenus autour du centre de la ville
const CITY_REACH_KM = 25; // villes dont on tire les peluches autour de moi
const CITY_CACHE_MS = 30 * 60 * 1000;
const WALK_FRESH_MS = 5 * 60 * 1000; // Balade « en cours » : signal < 5 min
const EXCLUDED_PARK_RE = /d[ée]jection|canisite|sanicanin|toilettes?\b/i;
const INTERNAL_EMAIL_RE = /(\+test|^hopetsit@|^dadaciao84@|@invalid\.example)/i;

// ── outils purs (testés) ────────────────────────────────────────────────────

function metersBetween(aLat, aLng, bLat, bLng) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const x = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}

/** « Paris 11e » → « paris », « Saint-Étienne » → « saint etienne ». */
function normalizeCityKey(city) {
  let base = String(city || '').trim();
  try { base = require('../utils/geocodeCity').baseCityName(base); } catch (_) { /* nom brut */ }
  return base
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[(,/]/)[0]
    .replace(/[-_'’.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fuseau horaire approché d'un lieu (heure d'été comprise) — mesuré en prod
 * le 02/10 : avec « longitude / 15 », Paris (UTC+2 en été) changeait de jour
 * à 2 h du matin. Europe et Amérique du Nord : vrais fuseaux ; ailleurs :
 * longitude / 15.
 */
function timeZoneFor(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
  if (la > 34 && la < 72 && ln > -11 && ln < 41) {
    if (ln < -5.5 || (la > 49.8 && ln < 1.8 && la < 61)) return 'Europe/London';
    if (ln > 22 && la < 60) return 'Europe/Athens';
    return 'Europe/Paris';
  }
  if (la > 14 && la < 72 && ln > -170 && ln < -50) {
    if (ln < -114) return 'America/Los_Angeles';
    if (ln < -101) return 'America/Denver';
    if (ln < -86) return 'America/Chicago';
    return 'America/New_York';
  }
  return null;
}

/** Jour LOCAL d'un lieu, AAAA-MM-JJ. [lat] facultatif (sans : Europe supposée si la longitude y est). */
function dayKeyFor(lng, now = Date.now(), lat = null) {
  const la = lat === null || lat === undefined ? (Number(lng) > -11 && Number(lng) < 41 ? 48 : (Number(lng) < -50 ? 35 : 0)) : lat;
  const tz = timeZoneFor(la, lng);
  if (tz) {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date(now));
    } catch (_) { /* repli ci-dessous */ }
  }
  const off = Math.round((Number(lng) || 0) / 15);
  return new Date(now + off * 3600 * 1000).toISOString().slice(0, 10);
}

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Générateur déterministe (même ville + même jour = même tirage). */
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Choisit 3 à 5 parcs (moins s'il n'y en a pas assez) et un type de peluche
 * pour chacun. [parks] = [{ _id, lat, lng, far }], déjà filtrés.
 * 667 — un lieu `far` (5 à 10 km du centre) ne passe jamais devant un lieu proche : les 3 premières peluches sont
 * proches tant qu'il y a des lieux proches.
 */
const NEAR_MIN_667 = 3;
function pickPlushies(parks, cityKey, day) {
  const rnd = seededRandom(hashString(`${cityKey}|${day}`));
  const want = 3 + Math.floor(rnd() * 3);
  const pool = [...parks].sort((a, b) => String(a._id).localeCompare(String(b._id)));
  const out = [];
  while (out.length < want && pool.length) {
    const near = out.length < NEAR_MIN_667 ? pool.filter((x) => !x.far) : [];
    const from = near.length ? near : pool;
    const p = from[Math.floor(rnd() * from.length)];
    pool.splice(pool.indexOf(p), 1);
    out.push({ slot: out.length, park: p, type: PLUSH_TYPES[Math.floor(rnd() * PLUSH_TYPES.length)] });
  }
  return out;
}

/** Lundi (AAAA-MM-JJ) de la semaine d'un jour AAAA-MM-JJ. */
function weekOf(day) {
  const d = new Date(`${day}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // lundi = 0
  return new Date(d.getTime() - dow * 86400000).toISOString().slice(0, 10);
}

/** Jour de la semaine (0 = lundi … 6) où la ville a SA peluche dorée. */
function goldenWeekday(cityKey, day) {
  return hashString(`gold|${cityKey}|${weekOf(day)}`) % 7;
}

/**
 * 28/11/2026 (BOB, ordre de Daniel « rajoute des peluches dorées ») — DEUX dorées par ville et par semaine.
 * Jours de la semaine (0 = lundi … 6) : le premier est celui d'avant (inchangé pour la semaine en cours), le second
 * est un AUTRE jour de la même semaine, tiré lui aussi de la ville et de la semaine.
 */
const GOLDEN_PER_WEEK = 2;
function goldenWeekdays(cityKey, day) {
  const first = goldenWeekday(cityKey, day);
  const second = (first + 1 + (hashString(`gold2|${cityKey}|${weekOf(day)}`) % 6)) % 7;
  return [first, second].slice(0, GOLDEN_PER_WEEK);
}

/** Ce jour est-il celui de la peluche dorée de la ville ? */
function isGoldenDay(cityKey, day) {
  const d = new Date(`${day}T00:00:00Z`);
  return goldenWeekdays(cityKey, day).includes((d.getUTCDay() + 6) % 7);
}

/** Jour précédent (AAAA-MM-JJ). */
function prevDay(day) {
  return new Date(Date.parse(`${day}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
}

/** Longueur de la série de jours consécutifs finissant à [day] dans [days]. */
function streakEndingAt(days, day) {
  const set = new Set(days);
  let n = 0;
  let d = day;
  while (set.has(d)) {
    n += 1;
    d = prevDay(d);
  }
  return n;
}

/** Un parc à chiens OSM public, utilisable pour une peluche ? */
function isUsablePark(poi) {
  if (!poi || poi.category !== 'park' || poi.status !== 'active') return false;
  if (poi.source !== 'seed' || !poi.osmId) return false; // OSM seulement
  if (EXCLUDED_PARK_RE.test(String(poi.title || ''))) return false;
  const c = poi.location && poi.location.coordinates;
  return Array.isArray(c) && c.length === 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]);
}

/**
 * Contrôle de vitesse entre deux positions horodatées (ms). Faux si plus de
 * 25 km/h. En dessous de 40 m on ne juge pas (bruit du GPS).
 */
function speedOk(a, b) {
  if (!a || !b) return true;
  const d = metersBetween(a.lat, a.lng, b.lat, b.lng);
  if (d < 40) return true;
  const dt = Math.max(1000, Math.abs(Number(b.t) - Number(a.t)));
  const kmh = (d / 1000) / (dt / 3600000);
  return kmh <= MAX_SPEED_KMH;
}

function isRealEmail(stored) {
  let email = stored;
  try { email = require('../utils/encryption').decrypt(stored); } catch (_) { /* en clair */ }
  return !INTERNAL_EMAIL_RE.test(String(email || '').trim().toLowerCase()) && !require('../utils/robot1912').isRobotEmail(email);
}

// ── villes actives ──────────────────────────────────────────────────────────

let _cities = null;
let _citiesAt = 0;

function _resetForTests() {
  _cities = null;
  _citiesAt = 0;
  _lastPos.clear();
  _testCache.clear();
}

function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** [{ key, label, lat, lng, users }] — calculé au plus toutes les 30 min. */
/**
 * 607 (BOB/ADA, 02/10) — ZONE de tirage = cellule de grille fixe, jamais le
 * libellé de ville (« Paris », « Parigi », « París » faisaient 3 tirages et un
 * Italien à Paris ne voyait pas les mêmes peluches qu'un Français).
 * 0,1° de latitude × 0,15° de longitude ≈ 11 × 11 km à Paris (mesuré :
 * avec 22 km, il ne restait qu'UNE peluche à 5 km du centre de Paris). La
 * clé ne dépend que des coordonnées : stable, la même pour tous.
 */
const ZONE_LAT_DEG = 0.1;
const ZONE_LNG_DEG = 0.15;
function zoneKeyFor(lat, lng) {
  return `z:${Math.floor(lat / ZONE_LAT_DEG)}:${Math.floor(lng / ZONE_LNG_DEG)}`;
}

async function activeCities({ now = Date.now(), force = false } = {}) {
  if (!force && _cities && now - _citiesAt < CITY_CACHE_MS) return _cities;
  const since = new Date(now - ACTIVE_DAYS * 86400000);
  const groups = new Map();
  for (const name of ['Owner', 'Sitter', 'Walker']) {
    const Model = require(`../models/${name}`);
    let docs = [];
    try {
      docs = await Model.find({
        'location.coordinates.1': { $exists: true },
        $or: [{ 'location.updatedAt': { $gte: since } }, { updatedAt: { $gte: since } }],
      }).select('email location city').limit(20000).lean();
    } catch (e) {
      logger.warn(`[plush] villes actives (${name}) : ${e.message}`);
    }
    for (const d of docs) {
      if (!isRealEmail(d.email)) continue;
      const label = String((d.location && d.location.city) || d.city || '').trim();
      const c = d.location && d.location.coordinates;
      if (!Array.isArray(c) || c.length !== 2) continue;
      if (!Number.isFinite(c[0]) || !Number.isFinite(c[1])) continue;
      const key = zoneKeyFor(c[1], c[0]);
      if (!groups.has(key)) groups.set(key, { key, labels: new Map(), lats: [], lngs: [] });
      const g = groups.get(key);
      if (label) {
        const base = normalizeCityKey(label) || label;
        const e = g.labels.get(base) || { n: 0, raw: label };
        e.n += 1;
        g.labels.set(base, e);
      }
      g.lats.push(c[1]);
      g.lngs.push(c[0]);
    }
  }
  _cities = [...groups.values()].map((g) => ({
    key: g.key,
    // Libellé affiché (collection) : le nom le plus fréquent de la zone.
    label: [...g.labels.values()].sort((a, b) => b.n - a.n)[0]?.raw || '',
    lat: median(g.lats),
    lng: median(g.lngs),
    users: g.lats.length,
  }));
  _citiesAt = now;
  return _cities;
}

// ── tirage ──────────────────────────────────────────────────────────────────

const FALLBACK_SPOT_TYPES = ['path_walk', 'chill', 'playground', 'swimming'];
const FALLBACK_POI_CATEGORIES = ['water', 'beach'];

/** Lieux publics de repli (PawSpots plein air, puis fontaines/plages OSM). */
// 618 (BOB, 18/10, demande de Daniel) — les peluches doivent BOUGER chaque
// jour. Mesuré en prod : dans une petite ville (Alhama de Murcia) le tirage
// n'a que 2 à 4 lieux possibles, donc les mêmes points revenaient tous les
// jours, dorée comprise. Trois remèdes, serveur seul :
//   1. un vivier plus large : les lieux publics de repli complètent dès qu'il
//      y a moins de POOL_MIN parcs, puis on élargit à PARK_RADIUS_WIDE_KM ;
//   2. une rotation : on écarte d'abord les lieux des 2 jours précédents, à
//      défaut ceux d'hier ; vivier minuscule = au moins UN lieu d'hier se
//      repose, et ce lieu change chaque jour ;
//   3. la dorée ne se pose jamais sur le lieu de la dorée précédente de la
//      ville quand un autre lieu est disponible.
const POOL_MIN = 8;            // en dessous, on complète le vivier
const PARK_RADIUS_WIDE_KM = 10; // 2e rayon quand le vivier reste trop petit
const ROTATION_DAYS = 2;        // lieux écartés en priorité

async function fallbackSites(city, day, taken, radiusKm = PARK_RADIUS_KM, already = []) {
  const within = { $geoWithin: { $centerSphere: [[city.lng, city.lat], radiusKm / 6371] } };
  const out = [];
  // Deux spots à moins de 60 m = le même lieu, y compris un lieu déjà retenu
  // par un appel précédent (rayon 5 km puis 10 km).
  const near = (lat, lng) => out.concat(already).some((o) => metersBetween(o.lat, o.lng, lat, lng) < 60);
  const push = (id, c) => {
    const k = String(id);
    if (taken.has(k) || !Array.isArray(c) || c.length !== 2) return;
    if (!Number.isFinite(c[0]) || !Number.isFinite(c[1])) return;
    taken.add(k);
    out.push({ _id: id, lng: c[0], lat: c[1], fallback: true });
  };
  try {
    const PawSpot = require('../models/PawSpot');
    const spots = await PawSpot.find({
      hidden: { $ne: true }, deletedAt: null, type: { $in: FALLBACK_SPOT_TYPES }, location: within,
    }).select('location').limit(200).lean();
    // Deux spots à moins de 60 m = le même lieu (ex. deux « paseo perros »).
    for (const s of spots) {
      const c = s.location && s.location.coordinates;
      if (!Array.isArray(c)) continue;
      if (near(c[1], c[0])) continue;
      push(s._id, c);
    }
  } catch (e) { logger.warn(`[plush] repli PawSpots ${city.key} : ${e.message}`); }
  try {
    const pois = await MapPOI.find({
      category: { $in: FALLBACK_POI_CATEGORIES }, status: 'active', source: 'seed', location: within,
    }).select('location').limit(200).lean();
    for (const p of pois) push(p._id, p.location && p.location.coordinates);
  } catch (e) { logger.warn(`[plush] repli POI ${city.key} : ${e.message}`); }
  if (out.length) {
    const used = await PawPlush.find({ day, poiId: { $in: out.map((o) => o._id) } }).select('poiId').lean();
    const u = new Set(used.map((x) => String(x.poiId)));
    return out.filter((o) => !u.has(String(o._id)));
  }
  return out;
}

/** Parcs à chiens OSM utilisables autour de la ville, hors lieux déjà pris. */
async function parkSites(city, day, taken, radiusKm) {
  const pois = await MapPOI.find({
    category: 'park',
    status: 'active',
    source: 'seed',
    location: { $geoWithin: { $centerSphere: [[city.lng, city.lat], radiusKm / 6371] } },
  }).select('title category status source osmId location').limit(500).lean();
  // Un parc ne porte qu'UNE peluche par jour, même s'il est proche de deux
  // villes actives (vu en prod le 02/10 : deux peluches au même point).
  const used = await PawPlush.find({ day, poiId: { $in: pois.map((p) => p._id) } }).select('poiId').lean();
  used.forEach((x) => taken.add(String(x.poiId)));
  const out = [];
  for (const p of pois) {
    if (!isUsablePark(p) || taken.has(String(p._id))) continue;
    taken.add(String(p._id));
    out.push({ _id: p._id, lng: p.location.coordinates[0], lat: p.location.coordinates[1] });
  }
  return out;
}

/**
 * Lieux où l'on peut poser une peluche aujourd'hui, en évitant ceux des jours
 * précédents. [pool] = [{ _id, lat, lng }] ; [usedByDay] = Map(jour → Set(id)).
 *  - assez de lieux neufs (jamais utilisés sur ROTATION_DAYS jours) → eux seuls ;
 *  - sinon ceux qui n'ont pas servi hier ;
 *  - vivier minuscule : tout le vivier moins UN lieu d'hier qui se repose,
 *    choisi par le jour (il change donc chaque jour).
 */
function rotationCandidates(pool, usedByDay, cityKey, day) {
  if (pool.length <= 1) return pool;
  const days = [...usedByDay.keys()].sort().reverse(); // le plus récent d'abord
  const yesterday = days.length ? usedByDay.get(days[0]) : new Set();
  const recent = new Set();
  days.forEach((d) => usedByDay.get(d).forEach((id) => recent.add(id)));
  const fresh = pool.filter((p) => !recent.has(String(p._id)));
  if (fresh.length >= 3) return fresh;
  const notYesterday = pool.filter((p) => !yesterday.has(String(p._id)));
  if (notYesterday.length >= 3) return notYesterday;
  const usedYesterday = pool.filter((p) => yesterday.has(String(p._id)));
  if (!usedYesterday.length) return pool;
  // Un lieu d'hier se repose : celui dont le hachage (lieu + jour) est le plus petit.
  const rest = usedYesterday
    .map((p) => ({ p, h: hashString(`rest|${cityKey}|${day}|${String(p._id)}`) }))
    .sort((a, b) => a.h - b.h)[0].p;
  return pool.filter((p) => String(p._id) !== String(rest._id));
}

/**
 * Rang (slot) de la peluche dorée parmi les tirages : jamais le lieu de la
 * dorée précédente de la ville quand un autre lieu existe.
 */
function goldenSlotFor(picks, lastGoldenPoiId) {
  if (!picks.length) return -1;
  const last = lastGoldenPoiId ? String(lastGoldenPoiId) : null;
  if (!last) return picks[0].slot;
  const other = picks.find((p) => String(p.park._id) !== last);
  return other ? other.slot : picks[0].slot;
}

/**
 * [nearOnly] (667) : complément autour d'une personne — lieux à 5 km seulement, jamais de dorée (la ville a déjà
 * les siennes).
 */
async function ensureDraw(city, { now = Date.now(), nearOnly = false } = {}) {
  const day = dayKeyFor(city.lng, now, city.lat);
  if (await PawPlush.exists({ cityKey: city.key, day })) return { day, created: 0 };
  const taken = new Set();
  let parks = await parkSites(city, day, taken, PARK_RADIUS_KM);
  // 610 (PAM, 04/10) — mesuré à Alhama de Murcia (Espagne) : AUCUN parc à
  // chiens OSM à moins de 5 km → 0 peluche pour Daniel et Cam en Balade.
  // Sans assez de parcs à chiens, on complète avec des lieux PUBLICS : les
  // PawSpots de plein air de la communauté (promenade, détente, aire de jeux,
  // baignade), puis les fontaines et plages OSM. Jamais une route ni une
  // adresse privée. 618 : dès que le vivier a moins de POOL_MIN lieux (pour
  // que les peluches puissent changer de place), puis rayon élargi.
  // 667 (14/12, Daniel à Pego : « les peluches ont disparu ») — mesuré en prod : 5 peluches posées pour Pego, AUCUNE à
  // moins de 5 km de lui, alors que 4 fontaines étaient tout près. Le tirage allait chercher des parcs jusqu'à 10 km
  // AVANT les lieux publics proches. Ordre désormais : le PROCHE d'abord (parcs à 5 km, puis lieux publics à 5 km s'il
  // y a moins de 3 parcs) ; le lointain (`far`) ne fait que compléter le vivier. Avec 3 parcs proches ou plus, le
  // tirage reste 100 % parcs à chiens (règle 610).
  if (parks.length < 3) parks = parks.concat(await fallbackSites(city, day, taken, PARK_RADIUS_KM, parks));
  if (!nearOnly && parks.length < POOL_MIN) {
    const far = (list) => list.map((x) => ({ ...x, far: true }));
    parks = parks.concat(far(await parkSites(city, day, taken, PARK_RADIUS_WIDE_KM)));
    if (parks.length < 3) parks = parks.concat(far(await fallbackSites(city, day, taken, PARK_RADIUS_WIDE_KM, parks)));
  }
  if (!parks.length) return { day, created: 0 };
  // Rotation : les lieux des jours précédents de CETTE ville.
  const prevDays = [];
  for (let d = day, i = 0; i < ROTATION_DAYS; i += 1) { d = prevDay(d); prevDays.push(d); }
  const usedByDay = new Map(prevDays.map((d) => [d, new Set()]));
  const previous = await PawPlush.find({ cityKey: city.key, day: { $in: prevDays }, copyOf: null, poiId: { $ne: null } })
    .select('day poiId').lean();
  previous.forEach((x) => usedByDay.get(x.day) && usedByDay.get(x.day).add(String(x.poiId)));
  const candidates = rotationCandidates(parks, usedByDay, city.key, day);
  const picks = pickPlushies(candidates, city.key, day);
  const golden = !nearOnly && isGoldenDay(city.key, day);
  let goldenSlot = -1;
  if (golden) {
    const lastGold = await PawPlush.findOne({ cityKey: city.key, golden: true, copyOf: null, day: { $lt: day } })
      .sort({ day: -1 }).select('poiId').lean();
    goldenSlot = goldenSlotFor(picks, lastGold && lastGold.poiId);
  }
  const expireAt = new Date(now + 3 * 86400000);
  let created = 0;
  for (const p of picks) {
    try {
      await PawPlush.create({
        cityKey: city.key,
        cityLabel: city.label,
        day,
        slot: p.slot,
        type: p.type,
        golden: golden && p.slot === goldenSlot,
        poiId: p.park._id,
        location: { type: 'Point', coordinates: [p.park.lng, p.park.lat] },
        // 28/11 — une dorée jamais attrapée reste 13 jours en base (les autres 3) : sans elle, le tirage suivant ne
        // savait plus où était la dernière dorée (lastGoldenDay vide dans l'admin) et pouvait la reposer au même endroit.
        // Elle ne s'attrape toujours que son jour (410 EXPIRED ensuite).
        expireAt: golden && p.slot === goldenSlot ? new Date(now + GOLDEN_KEEP_DAYS * 86400000) : expireAt,
      });
      created += 1;
    } catch (e) {
      if (e && e.code !== 11000) logger.warn(`[plush] tirage ${city.key} : ${e.message}`);
    }
  }
  if (created) logger.info(`🧸 [plush] ${created} peluche(s) posée(s) à ${city.key} (${day}) — vivier ${parks.length}, candidats ${candidates.length}`);
  return { day, created };
}

// ── 618 (ZOE, 19/10/2026) — COLLECTION DU MOIS ──────────────────────────────
// Décision de Daniel du 19/10 (PROCHAIN_BUILD_618.md §C). Chaque mois civil
// (fuseau Europe/Paris), les 5 types attrapés PENDANT ce mois = +500 (×2 si
// Premium, par awardPointsDetailed) + badge « Collection <mois> <année> »,
// une fois par mois (PawPlushBonus kind 'collector_month', key 'YYYY-MM').
// Démarre le 01/11/2026 : octobre reste la collection d'origine (bonus
// 'collector', inchangé), aucun bonus rétroactif.
const MONTHLY_POINTS = 500;
const MONTHLY_START_KEY = '2026-11';
const MONTHLY_TZ = 'Europe/Paris';
// Thème du mois : habillage dessiné EN CODE par l'app et le site (aucune image
// externe). Libellés en 9 langues (fr en es de it pt ko ja pl).
const MONTH_THEMES = Object.freeze({
  1: { theme: 'snow', color: '#5B8DEF', labels: { fr: 'Neige', en: 'Snow', es: 'Nieve', de: 'Schnee', it: 'Neve', pt: 'Neve', ko: '눈', ja: '雪', pl: 'Śnieg' } },
  2: { theme: 'hearts', color: '#E0457B', labels: { fr: 'Cœurs', en: 'Hearts', es: 'Corazones', de: 'Herzen', it: 'Cuori', pt: 'Corações', ko: '하트', ja: 'ハート', pl: 'Serca' } },
  3: { theme: 'spring', color: '#3FA34D', labels: { fr: 'Printemps', en: 'Spring', es: 'Primavera', de: 'Frühling', it: 'Primavera', pt: 'Primavera', ko: '봄', ja: '春', pl: 'Wiosna' } },
  4: { theme: 'flowers', color: '#D9569E', labels: { fr: 'Fleurs', en: 'Flowers', es: 'Flores', de: 'Blumen', it: 'Fiori', pt: 'Flores', ko: '꽃', ja: '花', pl: 'Kwiaty' } },
  5: { theme: 'picnic', color: '#E07A2E', labels: { fr: 'Pique-nique', en: 'Picnic', es: 'Pícnic', de: 'Picknick', it: 'Picnic', pt: 'Piquenique', ko: '소풍', ja: 'ピクニック', pl: 'Piknik' } },
  6: { theme: 'beach', color: '#1E9BD7', labels: { fr: 'Plage', en: 'Beach', es: 'Playa', de: 'Strand', it: 'Spiaggia', pt: 'Praia', ko: '해변', ja: 'ビーチ', pl: 'Plaża' } },
  7: { theme: 'summer', color: '#F2A516', labels: { fr: 'Été', en: 'Summer', es: 'Verano', de: 'Sommer', it: 'Estate', pt: 'Verão', ko: '여름', ja: '夏', pl: 'Lato' } },
  8: { theme: 'holidays', color: '#14A39A', labels: { fr: 'Vacances', en: 'Holidays', es: 'Vacaciones', de: 'Ferien', it: 'Vacanze', pt: 'Férias', ko: '휴가', ja: '夏休み', pl: 'Wakacje' } },
  9: { theme: 'back_to_school', color: '#7A3FB8', labels: { fr: 'Rentrée', en: 'Back to school', es: 'Vuelta al cole', de: 'Schulanfang', it: 'Ritorno a scuola', pt: 'Regresso às aulas', ko: '새 학기', ja: '新学期', pl: 'Powrót do szkoły' } },
  10: { theme: 'halloween', color: '#E8651A', labels: { fr: 'Halloween', en: 'Halloween', es: 'Halloween', de: 'Halloween', it: 'Halloween', pt: 'Halloween', ko: '핼러윈', ja: 'ハロウィン', pl: 'Halloween' } },
  11: { theme: 'autumn', color: '#C2571A', labels: { fr: 'Automne', en: 'Autumn', es: 'Otoño', de: 'Herbst', it: 'Autunno', pt: 'Outono', ko: '가을', ja: '秋', pl: 'Jesień' } },
  12: { theme: 'winter', color: '#2F6FD6', labels: { fr: 'Hiver', en: 'Winter', es: 'Invierno', de: 'Winter', it: 'Inverno', pt: 'Inverno', ko: '겨울', ja: '冬', pl: 'Zima' } },
});
// « Collection novembre 2026 » : noms des mois, 9 langues.
const MONTH_NAMES = Object.freeze({
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  it: ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'],
  pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
  ko: ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'],
  ja: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  pl: ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'],
});
const MONTHLY_LANGS = Object.freeze(Object.keys(MONTH_NAMES));
const COLLECTION_WORD = Object.freeze({
  fr: (m, y) => `Collection ${m} ${y}`, en: (m, y) => `${m} ${y} collection`,
  es: (m, y) => `Colección de ${m} ${y}`, de: (m, y) => `Sammlung ${m} ${y}`,
  it: (m, y) => `Collezione ${m} ${y}`, pt: (m, y) => `Coleção de ${m} ${y}`,
  ko: (m, y) => `${y}년 ${m} 컬렉션`, ja: (m, y) => `${y}年${m}コレクション`,
  pl: (m, y) => `Kolekcja ${m} ${y}`,
});

/** 'YYYY-MM' du mois civil en cours à Paris. */
function monthKeyFor(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: MONTHLY_TZ, year: 'numeric', month: '2-digit' })
    .format(new Date(now)).slice(0, 7);
}

/** Instant UTC du 1er du mois à 00:00 heure de Paris (UTC+1 ou UTC+2). */
function parisMonthStart(year, month) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: MONTHLY_TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const want = `${year}-${String(month).padStart(2, '0')}-01, 00:00`;
  for (const h of [1, 2, 0, 3]) {
    const t = Date.UTC(year, month - 1, 1, 0, 0) - h * 3600000;
    if (fmt.format(new Date(t)) === want) return new Date(t);
  }
  return new Date(Date.UTC(year, month - 1, 1, 0, 0) - 3600000);
}

/** Bornes [startsAt, endsAt) d'un mois 'YYYY-MM' (heure de Paris). */
function monthBounds(key) {
  const [y, m] = key.split('-').map(Number);
  const next = m === 12 ? [y + 1, 1] : [y, m + 1];
  return { startsAt: parisMonthStart(y, m), endsAt: parisMonthStart(next[0], next[1]) };
}

function monthlyLang(lang) {
  const l = String(lang || '').toLowerCase().slice(0, 2);
  return MONTHLY_LANGS.includes(l) ? l : 'fr';
}

/** Description du mois 'YYYY-MM' : thème, libellés, badge, bornes. */
function monthInfo(key, lang = 'fr') {
  const [y, m] = key.split('-').map(Number);
  const t = MONTH_THEMES[m];
  const l = monthlyLang(lang);
  const badgeLabels = Object.fromEntries(MONTHLY_LANGS.map((x) => [x, COLLECTION_WORD[x](MONTH_NAMES[x][m - 1], y)]));
  const { startsAt, endsAt } = monthBounds(key);
  return {
    key,
    theme: t.theme,
    label: t.labels[l],
    labels: t.labels,
    color: t.color,
    badge: `collection_${key}`,
    badgeLabel: badgeLabels[l],
    badgeLabels,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
  };
}

/** Mois actif de la collection (le 1er mois tant qu'on est avant le départ). */
function currentMonthlyKey(now = Date.now()) {
  const k = monthKeyFor(now);
  return k < MONTHLY_START_KEY ? MONTHLY_START_KEY : k;
}

/** La collection du mois a-t-elle commencé ? */
function monthlyStarted(now = Date.now()) {
  return now >= monthBounds(MONTHLY_START_KEY).startsAt.getTime();
}

/** Thème d'une capture faite à l'instant `at` (null avant le 01/11/2026). */
function themeAt(at) {
  const t = at ? new Date(at).getTime() : NaN;
  if (!Number.isFinite(t) || !monthlyStarted(t)) return null;
  return MONTH_THEMES[Number(monthKeyFor(t).slice(5, 7))].theme;
}

/** Types attrapés par la personne pendant le mois `key`. */
async function monthlyCaughtTypes(personKey, key) {
  const { startsAt, endsAt } = monthBounds(key);
  const types = await PawPlush.distinct('type', {
    caughtByPerson: personKey,
    'caughtBy.at': { $gte: startsAt, $lt: endsAt },
  });
  return PLUSH_TYPES.filter((t) => types.includes(t));
}

/** Bloc `monthly` de GET /plush/collection. */
async function monthlyFor(personKey, { now = Date.now(), lang = 'fr' } = {}) {
  const key = currentMonthlyKey(now);
  const info = monthInfo(key, lang);
  const started = monthlyStarted(now);
  const caughtTypes = started ? await monthlyCaughtTypes(personKey, key) : [];
  const bonusGranted = started
    ? !!(await PawPlushBonus.exists({ personKey, kind: 'collector_month', key }))
    : false;
  return {
    ...info,
    caughtTypes,
    complete: caughtTypes.length === PLUSH_TYPES.length,
    bonusPoints: MONTHLY_POINTS,
    bonusGranted,
    started,
  };
}

// ── Balade en cours (côté serveur) ──────────────────────────────────────────

async function personOf(userId) {
  const { personIds } = require('../utils/personScope');
  const ids = await personIds(userId);
  const list = ids.length ? ids : [String(userId)];
  return { ids: list, key: require('../utils/followers589').personKey(list), test: await isTestPerson(list) };
}

/** Un des profils de la personne est un compte de test (+test) ? */
const _testCache = new Map();
async function isTestPerson(ids) {
  const k = [...ids].map(String).sort().join(',');
  if (_testCache.has(k)) return _testCache.get(k);
  const { isTestAccountEmail } = require('../utils/testAccount2809');
  let test = false;
  for (const name of ['Owner', 'Sitter', 'Walker']) {
    try {
      const docs = await require(`../models/${name}`).find({ _id: { $in: ids } }).select('email').lean();
      if (docs.some((d) => isTestAccountEmail(d.email))) test = true;
    } catch (_) { /* id d'un autre modèle */ }
  }
  _testCache.set(k, test);
  return test;
}

/**
 * Peluches attrapées AVANT cette règle par un compte de test : on les rend
 * aux vrais utilisateurs (l'original redevient libre, le compte de test garde
 * une copie). Appelé sur les peluches de la zone affichée.
 */
async function releaseTestCatches(plushes) {
  let released = 0;
  for (const p of plushes) {
    if (!p.caughtByPerson || p.testCopy || !p.caughtBy || !p.caughtBy.userId) continue;
    let ids = [p.caughtBy.userId];
    try { ids = await require('../utils/personScope').personIds(p.caughtBy.userId); } catch (_) { /* id seul */ }
    if (!(await isTestPerson(ids))) continue;
    try {
      await PawPlush.updateOne({ _id: p._id, caughtByPerson: p.caughtByPerson }, { $set: { caughtByPerson: null, 'caughtBy.userId': null, 'caughtBy.role': null, 'caughtBy.at': null, expireAt: new Date(Date.now() + 3 * 86400000) } });
      await PawPlush.create({
        cityKey: `test:${p.cityKey}:${p.caughtByPerson}`, cityLabel: p.cityLabel, day: p.day, slot: p.slot,
        type: p.type, golden: !!p.golden, poiId: p.poiId, location: p.location,
        caughtByPerson: p.caughtByPerson, caughtBy: p.caughtBy, copyOf: p._id, testCopy: true,
      }).catch(() => {});
      released += 1;
    } catch (e) {
      logger.warn(`[plush] libération ${p._id} : ${e.message}`);
    }
  }
  return released;
}

/** Session du direct de la personne si elle est EN COURS (signal récent). */
function walkSessionOf(ids, now = Date.now()) {
  const { getLiveSessionForIds } = require('../sockets/mapSocket');
  const s = getLiveSessionForIds(ids);
  if (!s) return null;
  if (now - Number(s.lastSeenAt || 0) > WALK_FRESH_MS) return null;
  return s;
}

// Dernière position vue par ce service (contrôle de vitesse entre deux appels).
const _lastPos = new Map(); // personKey → { lat, lng, t }

function publicPlush(p) {
  const c = p.location.coordinates;
  return { id: String(p._id), type: p.type, golden: !!p.golden, lat: c[1], lng: c[0], day: p.day };
}

// ── API ─────────────────────────────────────────────────────────────────────

// 667 — la liste attendait une lecture par ville du voisinage, l'une après l'autre, à CHAQUE appel (mesuré en prod le
// 14/12 : 3,4 s à Paris, 12,3 s à Dallas ; l'iPhone abandonnait). Un tirage fait n'est plus relu, une zone sans aucun
// lieu n'est retentée qu'une fois par heure, et les zones se lisent ensemble.
const EMPTY_RETRY_MS_667 = 60 * 60 * 1000;
const _drawn667 = new Map(); // `${clé}|${jour}` → ne plus regarder avant (ms)
async function drawOnce667(city, { now, nearOnly = false }) {
  const k = `${city.key}|${dayKeyFor(city.lng, now, city.lat)}`;
  if ((_drawn667.get(k) || 0) > now) return;
  try {
    const r = await ensureDraw(city, { now, nearOnly });
    const posed = r.created > 0 || await PawPlush.exists({ cityKey: city.key, day: r.day });
    if (_drawn667.size > 4000) _drawn667.clear();
    _drawn667.set(k, now + (posed ? 26 * 60 * 60 * 1000 : EMPTY_RETRY_MS_667));
  } catch (e) { logger.warn(`[plush] ${city.key} : ${e.message}`); }
}

/** 667 — case de ~5 km autour d'une personne, pour le complément de proximité. */
const nearKey667 = (lat, lng) => `z:n:${Math.floor(lat / 0.05)}:${Math.floor(lng / 0.05)}`;

// 667 (Daniel, 14/12 : « il faut des peluches dans chaque ville », un ami à Nice n'en voyait aucune) — au moins 3
// peluches à moins de 5 km, PARTOUT où quelqu'un ouvre la carte. Avant, seules les villes d'un membre actif depuis
// 30 jours avaient un tirage : 0 à Nice, Lyon, Nantes, Madrid, Londres, Tokyo… malgré des dizaines de parcs connus.
const NEAR_GOAL_667 = 3;
let _greenFetch667 = null; // remplaçable (tests)

/**
 * Lieux publics autour d'un point, demandés à OpenStreetMap : parcs, aires de jeux, plages, fontaines ; jamais un lieu
 * privé. Seulement là où la base de la carte n'a rien. Position arrondie (~100 m), aucune donnée de la personne.
 */
async function greenSites667(lat, lng) {
  if (String(process.env.PLUSH_OSM_667 || '').trim().toLowerCase() === 'off') return [];
  const fetchEls = _greenFetch667 || (process.env.NODE_ENV === 'test' ? null : require('./mapPoiSeedService').fetchOverpass);
  if (!fetchEls) return [];
  const around = `(around:4000,${lat.toFixed(3)},${lng.toFixed(3)})`;
  const open = '["access"!~"^(private|no|customers|permit)$"]';
  const els = await fetchEls(`[out:json][timeout:25];(nwr["leisure"~"^(park|dog_park|playground)$"]${open}${around};nwr["natural"="beach"]${open}${around};node["amenity"="drinking_water"]${open}${around};);out center 150;`);
  const out = [];
  for (const e of els || []) {
    const la = Number(e.lat ?? (e.center && e.center.lat)); const ln = Number(e.lon ?? (e.center && e.center.lon));
    if (!Number.isFinite(la) || !Number.isFinite(ln) || EXCLUDED_PARK_RE.test(String((e.tags && e.tags.name) || ''))) continue;
    if (!out.some((o) => metersBetween(o.lat, o.lng, la, ln) < 150)) out.push({ lat: la, lng: ln });
  }
  return out;
}

/** Complète jusqu'à NEAR_GOAL_667 peluches autour d'un point, sur ces lieux publics. En arrière-plan. */
const _topping667 = new Set();
async function topUp667({ key, label, lat, lng }, { now = Date.now() } = {}) {
  const day = dayKeyFor(lng, now, lat);
  const k = `osm|${key}|${day}`;
  if (_topping667.has(k) || (_drawn667.get(k) || 0) > now) return 0;
  _topping667.add(k);
  let created = 0;
  try {
    const sites = await greenSites667(lat, lng);
    const area = { $geoWithin: { $centerSphere: [[lng, lat], VIEW_RADIUS_M / 6371000] } };
    const here = await PawPlush.find({ day, copyOf: null, location: area }).select('location').lean();
    const busy = here.map((p) => ({ lat: p.location.coordinates[1], lng: p.location.coordinates[0] }));
    const slots = new Set((await PawPlush.find({ cityKey: key, day }).select('slot').lean()).map((p) => p.slot));
    const rnd = seededRandom(hashString(`osm|${key}|${day}`)); // change chaque jour
    const pool = sites.filter((x) => !busy.some((b) => metersBetween(b.lat, b.lng, x.lat, x.lng) < 150));
    for (let slot = 0; slot <= 4 && pool.length && busy.length < NEAR_GOAL_667; slot += 1) {
      if (slots.has(slot)) continue;
      const p = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      try {
        await PawPlush.create({
          cityKey: key, cityLabel: label, day, slot, type: PLUSH_TYPES[Math.floor(rnd() * PLUSH_TYPES.length)],
          location: { type: 'Point', coordinates: [p.lng, p.lat] }, expireAt: new Date(now + 3 * 86400000),
        });
        busy.push(p); created += 1;
      } catch (e) { if (e && e.code !== 11000) throw e; }
    }
    _drawn667.set(k, now + (busy.length ? 26 * 60 * 60 * 1000 : EMPTY_RETRY_MS_667));
    if (created) logger.info(`🧸 [plush] ${created} peluche(s) ajoutée(s) près de ${label || key} (${day}) — ${sites.length} lieux publics OSM`);
  } catch (e) {
    _drawn667.set(k, now + 10 * 60 * 1000); // carte OSM occupée : on réessaie dans 10 min
    logger.warn(`[plush] lieux publics ${key} : ${e.message}`);
  } finally { _topping667.delete(k); }
  return created;
}

async function listActive({ userId, lat, lng, now = Date.now() }) {
  await fixIndexesOnce();
  const empty = {
    walkActive: false, plushies: [], radiusM: VIEW_RADIUS_M,
    catchRadiusM: CATCH_RADIUS_M, reward: REWARD_POINTS, caughtToday: false,
    caughtTodayCount: 0, dailyMax: DAILY_MAX,
    nearbyCount: 0,
  };
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return empty;
  const me = await personOf(userId);
  const walking = !!walkSessionOf(me.ids, now);
  const cities = (await activeCities({ now }))
    .filter((c) => metersBetween(lat, lng, c.lat, c.lng) <= CITY_REACH_KM * 1000);
  for (let i = 0; i < cities.length; i += 8) await Promise.all(cities.slice(i, i + 8).map((c) => drawOnce667(c, { now })));
  const today = dayKeyFor(lng, now, lat);
  const days = [...new Set([today, ...cities.map((c) => dayKeyFor(c.lng, now, c.lat))])];
  const area = { $geoWithin: { $centerSphere: [[lng, lat], VIEW_RADIUS_M / 6371000] } };
  // Comptes de test : jamais « déjà attrapée aujourd'hui » (copies illimitées).
  const caughtTodayCount = me.test
    ? 0
    : await PawPlush.countDocuments({ caughtByPerson: me.key, day: today, testCopy: { $ne: true } });
  // 611 — « peluche(s) du jour » faites = quota atteint (2 par jour).
  const caughtToday = caughtTodayCount >= DAILY_MAX;
  // Peluches prises par un compte de test avant la règle des copies : rendues.
  try {
    const caught = await PawPlush.find({ day: { $in: days }, caughtByPerson: { $ne: null }, testCopy: { $ne: true }, location: area }).limit(60).lean();
    if (caught.length) await releaseTestCatches(caught);
  } catch (e) { logger.warn(`[plush] libération : ${e.message}`); }
  const free = SHARED_CATCH_611
    ? {
      day: { $in: days }, testCopy: { $ne: true }, copyOf: null, location: area,
      $or: [{ caughtByPerson: null }, { golden: { $ne: true }, caughtByPerson: { $ne: me.key } }],
    }
    : { day: { $in: days }, caughtByPerson: null, testCopy: { $ne: true }, location: area };
  // 667 — moins de 3 peluches à 5 km de cette personne : un complément autour d'ELLE, une fois par jour et par case de
  // ~5 km, sur les lieux publics de la carte ; s'il n'y en a pas assez, sur ceux d'OpenStreetMap (en arrière-plan : la
  // carte les montre à sa lecture suivante).
  const nearby667 = () => PawPlush.countDocuments({ day: { $in: days }, copyOf: null, location: area });
  if (!caughtToday && (await nearby667()) < NEAR_GOAL_667) {
    const label = [...cities].sort((x, y) => metersBetween(lat, lng, x.lat, x.lng) - metersBetween(lat, lng, y.lat, y.lng))[0]?.label || '';
    const spot = { key: nearKey667(lat, lng), label, lat, lng };
    await drawOnce667(spot, { now, nearOnly: true });
    if ((await nearby667()) < NEAR_GOAL_667) topUp667(spot, { now }).catch(() => {});
  }
  // Le compte de test ne revoit pas celles dont il a déjà une copie.
  // Peluches dont j'ai déjà une copie (test, ou « à deux » du 611) : plus montrées.
  const mine = new Set((await PawPlush.find({ caughtByPerson: me.key, copyOf: { $ne: null }, day: { $in: days } })
    .select('copyOf').lean()).map((x) => String(x.copyOf)));
  if (!walking) {
    // 607 (BOB/Daniel) — hors Balade : le NOMBRE seulement, jamais les
    // positions (rappel « N peluches près de toi »). 0 si la peluche du jour
    // est déjà prise : rien à proposer.
    if (caughtToday) return { ...empty, caughtToday, caughtTodayCount };
    const ids = await PawPlush.find(free).select('_id').limit(200).lean();
    const nearbyCount = ids.filter((p) => !mine.has(String(p._id))).length;
    return { ...empty, nearbyCount, caughtTodayCount };
  }
  // 611 — peluche du jour déjà attrapée : plus aucune peluche montrée en
  // Balade (elles ne s'attrapent plus aujourd'hui ; l'app 610 n'en dit rien
  // et la personne marchait vers une peluche impossible à prendre).
  if (caughtToday) {
    return { ...empty, walkActive: true, caughtToday, caughtTodayCount, plushies: [], nearbyCount: 0 };
  }
  let found = await PawPlush.find(free).limit(30).lean();
  if (mine.size) found = found.filter((p) => !mine.has(String(p._id)));
  return {
    ...empty, walkActive: true, caughtToday, caughtTodayCount, plushies: found.map(publicPlush),
    nearbyCount: found.length,
  };
}

class PlushError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

async function catchPlush({ userId, role, plushId, lat, lng, accuracy, now = Date.now() }) {
  await fixIndexesOnce();
  const mongoose = require('mongoose');
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new PlushError(400, 'POSITION_REQUIRED');
  if (!mongoose.isValidObjectId(plushId)) throw new PlushError(404, 'NOT_FOUND');
  const me = await personOf(userId);
  const session = walkSessionOf(me.ids, now);
  if (!session) throw new PlushError(403, 'WALK_REQUIRED');
  const plush = await PawPlush.findById(plushId).lean();
  if (!plush) throw new PlushError(404, 'NOT_FOUND');
  const [pLng, pLat] = plush.location.coordinates;
  if (plush.day !== dayKeyFor(pLng, now, pLat)) throw new PlushError(410, 'EXPIRED');
  if (plush.testCopy || plush.copyOf) throw new PlushError(404, 'NOT_FOUND');
  // 613 (06/10, Alhama : john a attrapé le Chiot à 22:26:16 et n'a RIEN vu) —
  // si la réponse de la 1re demande s'est perdue (réseau, app en arrière-
  // plan), la demande suivante de la MÊME personne recevait 409 et l'app
  // affichait « Trop tard : quelqu'un l'a attrapée juste avant toi ». On lui
  // rend sa capture (200, `already: true`), SANS recréditer de points.
  const mine = plush.caughtByPerson === me.key
    ? plush
    : await PawPlush.findOne({ caughtByPerson: me.key, copyOf: plush._id }).lean();
  if (mine) {
    return {
      ok: true,
      already: true,
      plush: { id: String(mine._id), type: mine.type, golden: !!mine.golden, day: mine.day, theme: themeAt(mine.caughtBy && mine.caughtBy.at) },
      points: Number.isFinite(mine.creditedPoints) ? mine.creditedPoints : null,
      lifetime: null,
      streak: 0,
      bonuses: [],
      boostUntil: null,
    };
  }
  // 611 — une ordinaire déjà prise par quelqu'un d'autre : copie à mon nom.
  const sharedCatch = !me.test && !!plush.caughtByPerson && SHARED_CATCH_611 && !plush.golden;
  if (plush.caughtByPerson && !me.test && !sharedCatch) throw new PlushError(409, 'ALREADY_CAUGHT');
  const here = { lat, lng, t: now };
  // Vitesse : depuis la dernière position du direct ET depuis mon dernier appel.
  const fromWalk = { lat: session.lat, lng: session.lng, t: Number(session.at) };
  const prev = _lastPos.get(me.key);
  _lastPos.set(me.key, here);
  if (!speedOk(fromWalk, here) || !speedOk(prev, here)) throw new PlushError(422, 'TOO_FAST');
  const distanceM = Math.round(metersBetween(lat, lng, pLat, pLng));
  const acc = Number(accuracy);
  const bonus = Number.isFinite(acc) && acc > 0 ? Math.min(acc, ACCURACY_BONUS_MAX_M) : 0;
  if (distanceM > CATCH_RADIUS_M + bonus) throw new PlushError(422, 'TOO_FAR', { distanceM });
  // 611 — une même peluche une fois par personne (copies comprises).
  if (await PawPlush.exists({ caughtByPerson: me.key, copyOf: plush._id, testCopy: { $ne: true } })) {
    throw new PlushError(409, 'ALREADY_CAUGHT');
  }
  // 611 — 2 par jour : rang de capture 1 ou 2, garanti par l'index unique
  // (jour, personne, rang) même si plusieurs demandes arrivent ensemble.
  const doneToday = me.test ? 0
    : await PawPlush.countDocuments({ caughtByPerson: me.key, day: plush.day, testCopy: { $ne: true } });
  if (doneToday >= DAILY_MAX) throw new PlushError(429, 'DAILY_LIMIT');
  let catchSlot = doneToday + 1;
  const withSlot = async (write) => {
    for (;;) {
      try {
        return await write(catchSlot);
      } catch (e) {
        if (e && e.code === 11000 && catchSlot < DAILY_MAX) { catchSlot += 1; continue; }
        if (e && e.code === 11000) throw new PlushError(429, 'DAILY_LIMIT');
        throw e;
      }
    }
  };
  let won;
  if (me.test) {
    // Compte de test : une COPIE, l'original reste libre pour les autres.
    if (await PawPlush.exists({ caughtByPerson: me.key, copyOf: plush._id })) {
      throw new PlushError(409, 'ALREADY_CAUGHT');
    }
    try {
      won = (await PawPlush.create({
        cityKey: `test:${plush.cityKey}:${me.key}`, cityLabel: plush.cityLabel, day: plush.day, slot: plush.slot,
        type: plush.type, golden: !!plush.golden, poiId: plush.poiId, location: plush.location,
        caughtByPerson: me.key, caughtBy: { userId: String(userId), role: role || 'owner', at: new Date(now) },
        copyOf: plush._id, testCopy: true,
      })).toObject();
    } catch (e) {
      if (e && e.code === 11000) throw new PlushError(429, 'DAILY_LIMIT');
      throw e;
    }
  }
  const createSharedCopy = () => withSlot(async (cs) => (await PawPlush.create({
    cityKey: `shared:${plush.cityKey}:${me.key}`, cityLabel: plush.cityLabel, day: plush.day, slot: plush.slot,
    type: plush.type, golden: false, poiId: plush.poiId, location: plush.location,
    caughtByPerson: me.key, caughtBy: { userId: String(userId), role: role || 'owner', at: new Date(now) },
    copyOf: plush._id, testCopy: false, catchSlot: cs,
  })).toObject());
  if (!won && sharedCatch) won = await createSharedCopy();
  if (!won) {
    won = await withSlot((cs) => PawPlush.findOneAndUpdate(
      { _id: plush._id, caughtByPerson: null },
      {
        $set: { caughtByPerson: me.key, catchSlot: cs, caughtBy: { userId: String(userId), role: role || 'owner', at: new Date(now) } },
        $unset: { expireAt: 1 },
      },
      { new: true },
    ).lean());
  }
  // Deux personnes au même instant sur une ordinaire : la seconde a sa copie.
  if (!won && SHARED_CATCH_611 && !plush.golden && !me.test) won = await createSharedCopy();
  if (!won) throw new PlushError(409, 'ALREADY_CAUGHT');
  const pp = require('./pawPointsService');
  const golden = !!won.golden;
  const award = await pp.awardPointsDetailed({
    userId, role, points: golden ? GOLDEN_POINTS : REWARD_POINTS,
    reason: `mini-peluche ${golden ? 'dorée ' : ''}${plush.type}`,
  });
  let points = award ? award.credited : 0;
  let lifetime = award ? award.lifetime : null;
  // 619 (BOB, 19/10) — Daniel : « +1000 au lieu de 500 » = le ×2 Paw Premium.
  // On le garde, et on le DIT : l'app pourra afficher « +500 ×2 Premium ».
  const premiumDoubled = !!(award && award.doubled);
  // 613 — mémorisé pour une éventuelle 2e demande de la même personne.
  try {
    await PawPlush.updateOne({ _id: won._id }, { $set: { creditedPoints: points } });
  } catch (_) { /* facultatif : la capture est déjà enregistrée */ }
  const bonuses = [];
  let boostUntil = null;
  if (golden) {
    boostUntil = await grantBoostHours(userId, role, GOLDEN_BOOST_HOURS, now);
    if (boostUntil) bonuses.push({ kind: 'golden_boost', hours: GOLDEN_BOOST_HOURS });
  }
  // Collection complète (5 types) : +500 une seule fois + badge « Collectionneur ».
  const types = await PawPlush.distinct('type', { caughtByPerson: me.key });
  if (PLUSH_TYPES.every((t) => types.includes(t))) {
    const b = await grantBonusOnce(me.key, 'collector', 'once', COLLECTOR_POINTS, { userId, role });
    if (b) {
      points += b.credited;
      lifetime = b.lifetime;
      bonuses.push({ kind: 'collector', points: b.credited, badge: 'collector' });
    }
  }
  // 618 — collection du mois (dès le 01/11/2026, heure de Paris) : les 5
  // types attrapés pendant le mois → +500 une fois par mois. Le bonus
  // 'collector' d'origine ci-dessus est inchangé.
  if (monthlyStarted(now)) {
    const mKey = monthKeyFor(now);
    const mTypes = await monthlyCaughtTypes(me.key, mKey);
    if (mTypes.length === PLUSH_TYPES.length) {
      const b = await grantBonusOnce(me.key, 'collector_month', mKey, MONTHLY_POINTS, { userId, role });
      if (b) {
        points += b.credited;
        lifetime = b.lifetime;
        bonuses.push({
          kind: 'collector_month', key: mKey, points: b.credited,
          theme: MONTH_THEMES[Number(mKey.slice(5, 7))].theme, badge: `collection_${mKey}`,
        });
      }
    }
  }
  // 7 jours de suite avec une capture : +200 à chaque série complète de 7.
  const days = await PawPlush.distinct('day', { caughtByPerson: me.key });
  const streak = streakEndingAt(days, won.day);
  if (streak > 0 && streak % STREAK_DAYS === 0) {
    const b = await grantBonusOnce(me.key, 'streak7', won.day, STREAK_POINTS, { userId, role });
    if (b) {
      points += b.credited;
      lifetime = b.lifetime;
      bonuses.push({ kind: 'streak7', points: b.credited, days: streak });
    }
  }
  return {
    ok: true,
    // 618 — thème du mois de la capture (null avant le 01/11/2026).
    plush: { id: String(won._id), type: won.type, golden, day: won.day, theme: themeAt(now) },
    points,
    lifetime,
    streak,
    bonuses,
    premiumDoubled,
    boostUntil: boostUntil ? boostUntil.toISOString() : null,
  };
}

/** Bonus accordé UNE fois (index unique) ; null s'il l'était déjà. */
async function grantBonusOnce(personKey, kind, key, pts, { userId, role }) {
  try {
    await PawPlushBonus.create({ personKey, kind, key, points: pts });
  } catch (e) {
    if (e && e.code === 11000) return null;
    throw e;
  }
  const r = await require('./pawPointsService').awardPointsDetailed({
    userId, role, points: pts, reason: `peluches : bonus ${kind}`,
  });
  return r || { credited: 0, lifetime: null };
}

/**
 * PawBoost offert : prolonge `boostExpiry` du profil (le même champ que
 * l'achat et la récompense « boost » des PawPoints, lu par la carte via
 * mapVisibility.isBoosted).
 */
async function grantBoostHours(userId, role, hours, now = Date.now()) {
  try {
    const r = String(role || '').toLowerCase();
    const Model = require(`../models/${r === 'walker' ? 'Walker' : r === 'sitter' ? 'Sitter' : 'Owner'}`);
    const u = await Model.findById(userId).select('boostExpiry');
    if (!u) return null;
    const base = u.boostExpiry && new Date(u.boostExpiry).getTime() > now ? new Date(u.boostExpiry).getTime() : now;
    u.boostExpiry = new Date(base + hours * 3600000);
    await u.save();
    return u.boostExpiry;
  } catch (e) {
    logger.warn(`[plush] PawBoost offert : ${e.message}`);
    return null;
  }
}

async function collection({ userId, now = Date.now(), lang = 'fr' }) {
  const me = await personOf(userId);
  const rows = await PawPlush.find({ caughtByPerson: me.key })
    .sort({ 'caughtBy.at': -1 }).limit(500).lean();
  const counts = Object.fromEntries(PLUSH_TYPES.map((t) => [t, 0]));
  let golden = 0;
  for (const r of rows) {
    counts[r.type] = (counts[r.type] || 0) + 1;
    if (r.golden) golden += 1;
  }
  const collector = !!(await PawPlushBonus.exists({ personKey: me.key, kind: 'collector' }));
  const today = rows.length ? rows[0].day : null;
  // 618 — collections du mois déjà gagnées (badges « Collection <mois> »).
  const monthlyWon = (await PawPlushBonus.find({ personKey: me.key, kind: 'collector_month' })
    .sort({ key: -1 }).select('key').lean())
    .map((b) => {
      const info = monthInfo(b.key, lang);
      return { key: b.key, theme: info.theme, color: info.color, badge: info.badge, badgeLabel: info.badgeLabel };
    });
  return {
    // 618 — collection du mois en cours (avant le 01/11 : startsAt futur, caughtTypes []).
    monthly: await monthlyFor(me.key, { now, lang }),
    monthlyBadges: monthlyWon,
    total: rows.length,
    counts,
    golden,
    types: PLUSH_TYPES,
    badges: collector ? ['collector'] : [],
    streak: today ? streakEndingAt(rows.map((r) => r.day), today) : 0,
    items: rows.map((r) => {
      const at = r.caughtBy && r.caughtBy.at ? new Date(r.caughtBy.at) : null;
      return {
        id: String(r._id), type: r.type, golden: !!r.golden, day: r.day, city: r.cityLabel || '',
        at: at ? at.toISOString() : null,
        // 618 — album rangé par mois (Paris) + thème du mois (null avant le 01/11).
        month: at ? monthKeyFor(at.getTime()) : String(r.day || '').slice(0, 7),
        theme: themeAt(at),
      };
    }),
  };
}

/** Le badge « Collectionneur » d'une personne (pour la fiche). */
async function hasCollectorBadge(userId) {
  const me = await personOf(userId);
  return !!(await PawPlushBonus.exists({ personKey: me.key, kind: 'collector' }));
}

/** Barème lisible par le catalogue PawPoints (ZOE) et le site (LEO). */
const PLUSH_RULES = Object.freeze({
  perPlush: REWARD_POINTS,
  perDay: DAILY_MAX,
  golden: { points: GOLDEN_POINTS, boostHours: GOLDEN_BOOST_HOURS, perCityPerWeek: GOLDEN_PER_WEEK },
  collector: { points: COLLECTOR_POINTS, badge: 'collector', types: PLUSH_TYPES.length },
  streak: { days: STREAK_DAYS, points: STREAK_POINTS },
  // 618 — collection du mois (contrat PROCHAIN_BUILD_618.md §C).
  monthly: {
    points: MONTHLY_POINTS,
    startsOn: `${MONTHLY_START_KEY}-01`,
    timeZone: MONTHLY_TZ,
    types: PLUSH_TYPES.length,
    themes: Object.entries(MONTH_THEMES).map(([m, t]) => ({ month: Number(m), theme: t.theme, color: t.color, labels: t.labels })),
  },
});

module.exports = {
  nearKey667, topUp667, greenSites667, NEAR_GOAL_667, // 667
  _resetDraws667: () => { _drawn667.clear(); _topping667.clear(); },
  _setGreenFetch667: (fn) => { _greenFetch667 = fn; },
  PLUSH_RULES,
  MONTHLY_POINTS,
  MONTHLY_START_KEY,
  MONTH_THEMES,
  monthKeyFor,
  monthBounds,
  monthInfo,
  monthlyStarted,
  themeAt,
  monthlyFor,
  GOLDEN_POINTS,
  GOLDEN_BOOST_HOURS,
  COLLECTOR_POINTS,
  STREAK_DAYS,
  STREAK_POINTS,
  weekOf,
  isGoldenDay,
  goldenWeekdays,
  GOLDEN_PER_WEEK,
  streakEndingAt,
  hasCollectorBadge,
  REWARD_POINTS,
  DAILY_MAX,
  CATCH_RADIUS_M,
  VIEW_RADIUS_M,
  MAX_SPEED_KMH,
  zoneKeyFor,
  _resetIndexFixForTests: () => { _indexFixed = false; },
  PLUSH_TYPES,
  PlushError,
  metersBetween,
  timeZoneFor,
  normalizeCityKey,
  dayKeyFor,
  pickPlushies,
  rotationCandidates,
  goldenSlotFor,
  POOL_MIN,
  isUsablePark,
  speedOk,
  isRealEmail,
  activeCities,
  ensureDraw,
  listActive,
  catchPlush,
  collection,
  releaseTestCatches,
  _resetForTests,
};
