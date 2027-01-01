/**
 * 667 (BOB, 18/12/2026) — ITINÉRAIRE VERS LE LIEU D'UNE RENCONTRE GRATUITE : GRATUIT.
 * Essai iPhone du 18/12 : « Voir l'itinéraire » d'une rencontre confirmée ouvrait la boutique PawFollow (402).
 * Comme le chemin vers un ami (friendRoute611) ou vers une peluche (plushRoute667), le calcul passe par Valhalla /
 * OSRM publics, sans coût. On vérifie que la destination est bien le lieu d'une rencontre de CETTE personne :
 *   · elle est le propriétaire ou le prestataire de la rencontre (ses 3 profils comptent) ;
 *   · la rencontre est proposée ou confirmée, et pas terminée depuis plus de 3 heures ;
 *   · le chemin mène à son lieu (à ~80 m près). Un lieu écrit à la main, sans position, n'ouvre rien : l'app ne
 *     propose pas d'itinéraire dans ce cas (on ne peut pas vérifier où il mène).
 * Aucun paramètre demandé à l'app : les apps déjà installées en profitent aussi. Les autres itinéraires gardent
 * leur règle d'abonnement. Coupe-circuit : MEET_ROUTE_667=off.
 *
 * 676 (PAM, accord de BOB du 01/01/2027) — rencontre « CHEZ MOI » : le domicile n'a pas de position enregistrée, le
 * gardien sans abonnement tombait sur la boutique au moment d'aller rencontrer le propriétaire. Exception ÉTROITE :
 *   · rencontre ACCEPTÉE par les deux, pas encore terminée, de CETTE personne ;
 *   · destination à ~80 m de l'adresse de cette rencontre (`homePoint676`).
 * L'adresse et sa position ne sont ni renvoyées ni écrites au journal d'ici.
 */
const TOLERANCE_M = 80;
const AFTER_MS = 3 * 3600 * 1000;
const OPEN = ['PENDING', 'ACCEPTED', 'RESCHEDULE_PROPOSED'];

function metersBetween(aLat, aLng, bLat, bLng) {
  const R = 6371000;
  const r = (d) => (d * Math.PI) / 180;
  const dLat = r(bLat - aLat);
  const dLng = r(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const off = () => /^(off|0|false|no)$/i.test(String(process.env.MEET_ROUTE_667 || '').trim());

// ── 676 : position d'un domicile (OpenStreetMap, 1 requête par seconde, en mémoire seulement) ──
const UA = 'HoPetSit/23.1 (https://www.hopetsit.com; contact@hopetsit.com)';
const GAP_MS = 1100; const TIMEOUT_MS = 5000; const MISS_TTL_MS = 10 * 60 * 1000; const CACHE_MAX = 500;
const _points = new Map(); // adresse nettoyée → { t, v, p }
let _fetchImpl = null; let _lastAt = 0; let _queue = Promise.resolve();
const DOOR = '(?:apt|apartment|appt|appartement|unit|suite|ste|floor|fl|b[âa]t|b[âa]timent|building|bldg|[ée]tage|escalier|esc|porte|door|digicode|code|interphone)';
/** Sans étage, appartement ni code de porte : inutiles pour trouver la rue, et rien de tel ne sort du serveur. Pure. */
function streetOnly676(address) {
  return String(address || '').replace(new RegExp(`(^|[\\s,])(?:${DOOR}\\b\\.?\\s*[:#]?\\s*[\\w-]*\\d[\\w-]*|\\d+\\s*(?:er|e|[èe]me|st|nd|rd|th)\\s+(?:[ée]tage|floor)|#\\s*[\\w-]+)(?=[\\s,]|$)`, 'giu'), '$1')
    .replace(/\s+/g, ' ').replace(/(?:\s*,\s*)+/g, ', ').replace(/^[\s,]+|[\s,]+$/g, '').slice(0, 140);
}
async function lookup676(q) {
  if (!_fetchImpl && process.env.NODE_ENV === 'test') return []; // jamais de réseau dans les tests
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: 'jsonv2', limit: '5', addressdetails: '1' })}`;
  if (_fetchImpl) return _fetchImpl(url);
  const wait = _lastAt + GAP_MS - Date.now();
  if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
  _lastAt = Date.now();
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  return r.ok ? r.json() : [];
}
/** Une rue au moins (jamais le centre d'une ville) ; à plusieurs réponses, la plus proche du propriétaire. Pure. */
function pick676(rows, near) {
  const l = (Array.isArray(rows) ? rows : []).map((x) => ({ lat: Number(x && x.lat), lng: Number(x && x.lon), ad: (x && x.address) || {} }))
    .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng) && (x.ad.road || x.ad.house_number || x.ad.pedestrian));
  if (!l.length) return null;
  const best = near ? l.slice().sort((a, b) => metersBetween(near.lat, near.lng, a.lat, a.lng) - metersBetween(near.lat, near.lng, b.lat, b.lng))[0] : l[0];
  return { lat: best.lat, lng: best.lng };
}
const keyOf676 = (m) => `${m.ownerId}|${streetOnly676(m.homeAddress)}`;
/** La position déjà trouvée, sans attendre. */
function knownPoint676(m) { const hit = _points.get(keyOf676(m)); return (hit && hit.v) || null; }
/** La position du domicile de cette rencontre, ou null. Ne lève jamais, n'écrit jamais l'adresse. */
async function homePoint676(m) {
  if (!m || m.placeKind !== 'home' || !m.homeAddress) return null;
  const key = keyOf676(m);
  const hit = _points.get(key);
  if (hit && (hit.v || hit.p || Date.now() - hit.t < MISS_TTL_MS)) return hit.p || hit.v;
  const run = _queue.then(async () => {
    let v = null;
    try {
      let near = null;
      const o = await require('../models/Owner').findById(m.ownerId).select('location.coordinates').lean();
      const c = o && o.location && o.location.coordinates;
      if (Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) && !(c[0] === 0 && c[1] === 0)) near = { lat: c[1], lng: c[0] };
      v = pick676(await lookup676(streetOnly676(m.homeAddress)), near);
    } catch (_) { require('./logger').warn('[meetRoute667] position du domicile indisponible'); }
    _points.set(key, { t: Date.now(), v, p: null });
    return v;
  });
  _queue = run.catch(() => null);
  if (_points.size >= CACHE_MAX) _points.delete(_points.keys().next().value);
  _points.set(key, { t: Date.now(), v: null, p: run });
  return run;
}

/** 676 — (toLat, toLng) est-il le domicile d'une rencontre acceptée et pas finie de l'une de ces personnes ? */
async function homeRouteAllowed676({ PreMeet, ids, toLat, toLng, now }) {
  const homes = await PreMeet.find({
    status: 'ACCEPTED', active: true, placeKind: 'home', $or: [{ ownerId: { $in: ids } }, { providerId: { $in: ids } }], startAt: { $gte: new Date(now - 2 * 3600 * 1000) },
  }).select('ownerId placeKind homeAddress startAt durationMin').limit(10).lean();
  for (const m of homes) {
    if (now > new Date(m.startAt).getTime() + (Number(m.durationMin) || 30) * 60000) continue;
    // eslint-disable-next-line no-await-in-loop
    const p = await homePoint676(m);
    if (p && metersBetween(toLat, toLng, p.lat, p.lng) <= TOLERANCE_M) return true;
  }
  return false;
}

/** true si (toLat, toLng) est le lieu d'une rencontre ouverte de cette personne. Ne lève jamais. */
async function meetRouteAllowed({ userId, toLat, toLng, now = Date.now() }) {
  try {
    if (off() || !userId || !Number.isFinite(toLat) || !Number.isFinite(toLng)) return false;
    let ids = [String(userId)];
    try { ids = (await require('./personScope').personIds(userId)).map(String); } catch (_) { /* un seul profil */ }
    const PreMeet = require('../models/PreMeet667');
    const meets = await PreMeet.find({
      status: { $in: OPEN },
      $or: [{ ownerId: { $in: ids } }, { providerId: { $in: ids } }],
      startAt: { $gte: new Date(now - 24 * 3600 * 1000) },
    }).select('lat lng startAt durationMin').limit(50).lean();
    const place = meets.some((m) => {
      const end = new Date(m.startAt).getTime() + (Number(m.durationMin) || 30) * 60000;
      return now <= end + AFTER_MS && Number.isFinite(m.lat) && Number.isFinite(m.lng) && metersBetween(toLat, toLng, m.lat, m.lng) <= TOLERANCE_M;
    });
    return place || await homeRouteAllowed676({ PreMeet, ids, toLat, toLng, now });
  } catch (e) {
    require('./logger').warn(`[meetRoute667] ${e && e.message ? e.message : e}`);
    return false;
  }
}

const _test676 = { setFetch: (fn) => { _fetchImpl = fn; }, reset: () => { _points.clear(); _fetchImpl = null; _queue = Promise.resolve(); } };
module.exports = { meetRouteAllowed, TOLERANCE_M, homePoint676, knownPoint676, streetOnly676, _test676 };
