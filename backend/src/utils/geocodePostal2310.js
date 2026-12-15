/**
 * 23/10/2026 (BOB, ordre de Daniel « vérifie les positions GPS, elles sortent toutes du même
 * endroit ») — OÙ EST CE CODE POSTAL ?
 *
 * Un compte inscrit avec sa ville seule, ou une demande publiée sur le site avec une ville,
 * était placé au CENTRE de la ville (geocodeCity) : 16 propriétaires et 13 prestataires au
 * même point à Paris / New York. Le site demande désormais le code postal (inscription et
 * « Publier ma demande ») ; ici on le transforme en position.
 *
 * Nominatim (OpenStreetMap, sans clé), `postalcode` + `country`, 1 requête à la fois,
 * mémorisé en RAM (un code postal ne bouge pas), échec mémorisé 1 h. En cas d'échec on
 * renvoie null et l'appelant garde le comportement d'avant : jamais d'erreur visible.
 */
const logger = require('./logger');
const UA = 'HoPetSit/23.1 (https://www.hopetsit.com; contact@hopetsit.com)';
const TIMEOUT_MS = 5000;
const MISS_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX = 2000;
const _cache = new Map();
let _chain = Promise.resolve();

const cleanCode = (v) => String(v == null ? '' : v).toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 10);
const cleanCountry = (v) => String(v == null ? '' : v).toLowerCase().replace(/[^a-z]/g, '').slice(0, 2);

/** Pays ISO-2 à partir du pays, sinon de la langue (fr → France, en → USA), sinon de la forme du code. */
function guessCountry(country, lang, code) {
  const c = cleanCountry(country);
  if (c.length === 2) return c;
  const l = String(lang || '').toLowerCase().slice(0, 2);
  if (l === 'fr' && /^\d{5}$/.test(code)) return 'fr';
  if (l === 'en' && /^\d{5}$/.test(code)) return 'us';
  if (l === 'es' && /^\d{5}$/.test(code)) return 'es';
  if (l === 'de' && /^\d{5}$/.test(code)) return 'de';
  if (l === 'it' && /^\d{5}$/.test(code)) return 'it';
  if (l === 'pt' && /^\d{4}(\d{3})?$/.test(code)) return 'pt';
  if (l === 'pl' && /^\d{5}$/.test(code)) return 'pl';
  return '';
}

async function fetchNominatim(code, country) {
  const q = new URLSearchParams({ postalcode: code, country, format: 'json', limit: '1', addressdetails: '1' });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    if (!r.ok) return null;
    const d = await r.json();
    const a = Array.isArray(d) && d[0];
    if (!a || !a.lat || !a.lon) return null;
    const ad = a.address || {};
    // ville : la plus précise connue ; un code postal isolé (outre-mer, zone rurale) n'a parfois que
    // la région ou le premier segment du libellé → on garde quand même la position.
    const city = ad.city || ad.town || ad.village || ad.municipality || ad.suburb || ad.county
      || ad.state || String(a.display_name || '').split(',')[0].trim() || '';
    const lat = Number(a.lat); const lng = Number(a.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !city) return null;
    return { city, lat, lng, postalCode: code, country: country.toUpperCase() };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * geocodePostal(code, { country, lang }) → { city, lat, lng, postalCode, country } | null
 */
async function geocodePostal(rawCode, { country, lang } = {}) {
  const code = cleanCode(rawCode);
  if (code.length < 3) return null;
  const cc = guessCountry(country, lang, code);
  if (!cc) return null;
  const key = `${cc}:${code}`;
  const hit = _cache.get(key);
  if (hit && (hit.v || Date.now() - hit.t < MISS_TTL_MS)) return hit.v;
  // une requête Nominatim à la fois (politesse) ; une seconde d'écart après un vrai appel
  const run = _chain.then(async () => {
    let v = null;
    try { v = await fetchNominatim(code, cc); } catch (e) { logger.warn(`[geocodePostal] ${key} : ${e?.message || e}`); }
    if (_cache.size >= CACHE_MAX) _cache.delete(_cache.keys().next().value);
    _cache.set(key, { t: Date.now(), v });
    await new Promise((r) => setTimeout(r, 1000));
    return v;
  });
  _chain = run.catch(() => null);
  return run;
}

/** Position d'un compte ou d'une demande : code postal d'abord, sinon null. */
async function locationFromPostal(postalCode, { country, lang, city } = {}) {
  const g = await geocodePostal(postalCode, { country, lang });
  if (!g) return null;
  const c = typeof city === 'string' && city.trim() ? city.trim() : g.city;
  return { city: c, lat: g.lat, lng: g.lng, postalCode: g.postalCode };
}

// ── 652 (PAM, 02/12/2026, ordre de Daniel « corrige tout et build tout ») ──────────────────────────────────────────
// TOUTES les villes d'un code postal (une seule ne suffit pas : en France un code couvre souvent plusieurs communes),
// pour l'app (« 📍 Ville, Pays » sous le champ, choix dans une petite liste) et le site (LEO), par GET /geo/postal.
//   · France : geo.api.gouv.fr (API publique de l'État, sans clé) = la liste officielle des communes du code ;
//     en panne ou vide → Nominatim en secours.
//   · ailleurs : Nominatim (`postalcode` + `countrycodes`, 10 réponses), villes dédoublonnées.
// Résultat { places: [{ city, country, lat?, lng? }], failed } — `failed` = la source n'a PAS répondu (≠ code inconnu),
// jamais gardé en mémoire. Les réponses (même vides) sont gardées 12 h. Nominatim reste à 1 requête à la fois.
const GOUV = 'https://geo.api.gouv.fr/communes';
const PLACES_MAX = 8;
const PLACES_TTL_MS = 12 * 60 * 60 * 1000;
const _pcache = new Map();

const _num = (v) => (Number.isFinite(Number(v)) ? Number(v) : undefined);
function _place(city, country, lat, lng) {
  const c = String(city || '').trim().slice(0, 80);
  if (!c) return null;
  const out = { city: c, country: String(country || '').toUpperCase().slice(0, 2) };
  const la = _num(lat); const lo = _num(lng);
  if (la !== undefined && lo !== undefined && Math.abs(la) <= 90 && Math.abs(lo) <= 180) { out.lat = la; out.lng = lo; }
  return out;
}
function _uniq(list) {
  const seen = new Set();
  const out = [];
  for (const p of list) {
    if (!p) continue;
    const k = `${p.country}|${p.city.toLowerCase()}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
    if (out.length >= PLACES_MAX) break;
  }
  return out;
}

async function _fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    if (!r.ok) return { failed: true, data: null };
    return { failed: false, data: await r.json() };
  } catch (_) {
    return { failed: true, data: null };
  } finally {
    clearTimeout(timer);
  }
}

// 14/12/2026 (SAM) — Paris, Lyon, Marseille : geo.api.gouv.fr rend le centre de la COMMUNE entière (75016 → centre de
// Paris, à 6 km du 16e). Centres officiels des arrondissements (même API, type=arrondissement-municipal), figés ici :
// un arrondissement ne bouge pas et l'API répond par intermittence. [lat, lng]
const ARRONDISSEMENTS = {
  '13001': [43.3002, 5.3828], '13002': [43.3225, 5.3497], '13003': [43.3113, 5.3806], '13004': [43.3063, 5.4002],
  '13005': [43.2925, 5.4006], '13006': [43.2876, 5.3814], '13007': [43.2796, 5.3274], '13008': [43.215, 5.3256],
  '13009': [43.2366, 5.4523], '13010': [43.2743, 5.4243], '13011': [43.2877, 5.4787], '13012': [43.3071, 5.4418],
  '13013': [43.3528, 5.4301], '13014': [43.3468, 5.3915], '13015': [43.3531, 5.3653], '13016': [43.3642, 5.3161],
  '69001': [45.7701, 4.8264], '69002': [45.7464, 4.8265], '69003': [45.7514, 4.8685], '69004': [45.7805, 4.826],
  '69005': [45.756, 4.8012], '69006': [45.7753, 4.8548], '69007': [45.7321, 4.8393], '69008': [45.7342, 4.8695],
  '69009': [45.7836, 4.8128], '75001': [48.862, 2.3359], '75002': [48.8677, 2.3411], '75003': [48.8626, 2.3593],
  '75004': [48.8541, 2.3569], '75005': [48.8454, 2.3514], '75006': [48.8495, 2.3307], '75007': [48.8548, 2.3115],
  '75008': [48.8732, 2.3111], '75009': [48.8771, 2.3379], '75010': [48.876, 2.3624], '75011': [48.8601, 2.3816],
  '75012': [48.8342, 2.4173], '75013': [48.8303, 2.3656], '75014': [48.8297, 2.323], '75015': [48.8417, 2.2937],
  '75016': [48.8572, 2.263], '75017': [48.8874, 2.305], '75018': [48.8919, 2.3487], '75019': [48.8871, 2.3878],
  '75020': [48.8625, 2.3966], '75116': [48.8572, 2.263],
};

/** France : communes officielles du code (5 chiffres). */
async function _gouvPlaces(code) {
  if (!/^\d{5}$/.test(code)) return { failed: false, places: [] };
  const q = new URLSearchParams({ codePostal: code, fields: 'nom,centre', format: 'json' });
  const { failed, data } = await _fetchJson(`${GOUV}?${q}`);
  if (failed || !Array.isArray(data)) return { failed: true, places: [] };
  const places = data.map((c) => {
    const arr = /^(Paris|Lyon|Marseille)$/.test(String(c && c.nom)) ? ARRONDISSEMENTS[code] : null;
    if (arr) return _place(c.nom, 'FR', arr[0], arr[1]);
    const co = c && c.centre && Array.isArray(c.centre.coordinates) ? c.centre.coordinates : [];
    return _place(c && c.nom, 'FR', co[1], co[0]);
  });
  return { failed: false, places: _uniq(places).sort((a, b) => a.city.localeCompare(b.city, 'fr')) };
}

// ZOE 02/12 (contrôle 652) — la file « 1 à la fois » est PARTAGÉE avec geocodePostal / locationFromPostal, donc avec
// la publication classique (postController) et l'inscription. Une route publique ne doit pas pouvoir l'allonger sans
// fin (plusieurs adresses IP, ou une rafale de recherches) : au-delà de GEO_POSTAL_QUEUE_652 recherches de villes en
// attente (3 par défaut), la suivante répond « source indisponible » (503 → l'app et le site n'affichent rien).
let _placesPending = 0;
const _placesQueueMax = () => Number(process.env.GEO_POSTAL_QUEUE_652) || 3;

/** Nominatim : villes du code dans un ou plusieurs pays (ISO-2 minuscules). Passe par la file « 1 à la fois ». */
function _nominatimPlaces(code, countries) {
  if (_placesPending >= _placesQueueMax()) return Promise.resolve({ failed: true, places: [] });
  _placesPending += 1;
  const run = _chain.then(async () => {
    const q = new URLSearchParams({ postalcode: code, countrycodes: countries.join(','), format: 'json', limit: '10', addressdetails: '1' });
    const { failed, data } = await _fetchJson(`https://nominatim.openstreetmap.org/search?${q}`);
    await new Promise((r) => setTimeout(r, process.env.NODE_ENV === 'test' ? 0 : 1000));
    if (failed || !Array.isArray(data)) return { failed: true, places: [] };
    const places = data.map((a) => {
      const ad = (a && a.address) || {};
      const cc = String(ad.country_code || (countries.length === 1 ? countries[0] : '')).toUpperCase();
      const city = ad.city || ad.town || ad.village || ad.municipality || ad.suburb || ad.county || '';
      return cc ? _place(city, cc, a && a.lat, a && a.lon) : null;
    });
    return { failed: false, places: _uniq(places) };
  }).finally(() => { _placesPending -= 1; });
  _chain = run.catch(() => null);
  return run;
}

/**
 * postalPlaces(code, country) → { places, failed }. `country` = ISO-2 ; `opts.countries` = liste de pays où chercher
 * (recherche « ailleurs »), sinon le seul `country`.
 */
async function postalPlaces(rawCode, country, opts = {}) {
  const code = cleanCode(rawCode);
  const cc = cleanCountry(country);
  const list = (Array.isArray(opts.countries) && opts.countries.length ? opts.countries : [cc])
    .map(cleanCountry).filter((c) => c.length === 2);
  if (code.length < 3 || !list.length) return { places: [], failed: false };
  const key = `${list.join(',')}:${code}`;
  const hit = _pcache.get(key);
  if (hit && Date.now() - hit.t < PLACES_TTL_MS) return { places: hit.v, failed: false };
  let out = { places: [], failed: false };
  if (list.length === 1 && list[0] === 'fr') {
    out = await _gouvPlaces(code);
    if (out.failed || !out.places.length) {
      // Un code vide pour l'une des deux sources suffit à dire « inconnu » ; « en panne » seulement si les DEUX le sont.
      const n = await _nominatimPlaces(code, ['fr']);
      out = n.places.length ? n : { places: [], failed: out.failed && n.failed };
    }
  } else {
    out = await _nominatimPlaces(code, list);
  }
  if (!out.failed) {
    if (_pcache.size >= CACHE_MAX) _pcache.delete(_pcache.keys().next().value);
    _pcache.set(key, { t: Date.now(), v: out.places });
  }
  return out;
}

// ── 653 (04/12/2026, ordre de Daniel « faut repenser ce truc code postal ville pays ») ─────────────────────────────
// La personne CHOISIT son pays (drapeau visible) et tape son code postal OU le nom de sa ville : plus aucune devinette.
// cityPlaces(nom, pays) → { places: [{ city, country, lat, lng, postalCode?, postalCodes?, region? }], failed }.
//   · France : geo.api.gouv.fr (communes par nom, les plus peuplées d'abord), avec les codes postaux de la commune ;
//   · ailleurs : Nominatim (`city` + `countrycodes`), par la même file « 1 à la fois ».
const cleanCityName = (v) => String(v == null ? '' : v).normalize('NFC').replace(/[^\p{L}\p{M}0-9 .'’\-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
async function _gouvCities(name) {
  const q = new URLSearchParams({ nom: name, fields: 'nom,centre,codesPostaux,departement', boost: 'population', limit: '6', format: 'json' });
  const { failed, data } = await _fetchJson(`${GOUV}?${q}`);
  if (failed || !Array.isArray(data)) return { failed: true, places: [] };
  const places = data.map((c) => {
    const co = c && c.centre && Array.isArray(c.centre.coordinates) ? c.centre.coordinates : [];
    const p = _place(c && c.nom, 'FR', co[1], co[0]);
    if (!p || p.lat === undefined) return null;
    const codes = Array.isArray(c.codesPostaux) ? c.codesPostaux.filter((x) => /^\d{5}$/.test(String(x))).map(String).sort() : [];
    if (codes.length === 1) p.postalCode = codes[0];
    if (codes.length > 1) p.postalCodes = codes.slice(0, 30);
    if (c.departement && c.departement.nom) p.region = String(c.departement.nom).slice(0, 60);
    return p;
  });
  return { failed: false, places: _uniqRegion(places) };
}
const _fold = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function _uniqRegion(list) {
  const seen = new Set(); const out = [];
  for (const p of list) {
    if (!p) continue;
    const k = `${p.country}|${p.city.toLowerCase()}|${(p.region || '').toLowerCase()}`;
    if (seen.has(k)) continue;
    seen.add(k); out.push(p);
    if (out.length >= 6) break;
  }
  return out;
}
function _nominatimCities(name, cc) {
  if (_placesPending >= _placesQueueMax()) return Promise.resolve({ failed: true, places: [] });
  _placesPending += 1;
  const run = _chain.then(async () => {
    const q = new URLSearchParams({ city: name, countrycodes: cc, format: 'json', limit: '6', addressdetails: '1' });
    const { failed, data } = await _fetchJson(`https://nominatim.openstreetmap.org/search?${q}`);
    await new Promise((r) => setTimeout(r, process.env.NODE_ENV === 'test' ? 0 : 1000));
    if (failed || !Array.isArray(data)) return { failed: true, places: [] };
    const places = data.map((a) => {
      const ad = (a && a.address) || {};
      const city = ad.city || ad.town || ad.village || ad.municipality || '';
      const p = _place(city, String(ad.country_code || cc).toUpperCase(), a && a.lat, a && a.lon);
      if (!p || p.lat === undefined || p.country !== cc.toUpperCase()) return null;
      // Nominatim rend aussi un QUARTIER du même nom dans une autre ville (« Southlake » → Hoover, Alabama) : on ne garde
      // que les villes dont le nom contient ce qui a été tapé.
      if (!_fold(p.city).includes(_fold(name))) return null;
      const region = ad.state || ad.province || ad.region || ad.county || '';
      if (region) p.region = String(region).slice(0, 60);
      return p;
    });
    return { failed: false, places: _uniqRegion(places) };
  }).finally(() => { _placesPending -= 1; });
  _chain = run.catch(() => null);
  return run;
}
const _ccache = new Map();
async function cityPlaces(rawName, country) {
  const name = cleanCityName(rawName);
  const cc = cleanCountry(country);
  if (name.length < 2 || cc.length !== 2) return { places: [], failed: false };
  const key = `${cc}:${name.toLowerCase()}`;
  const hit = _ccache.get(key);
  if (hit && Date.now() - hit.t < PLACES_TTL_MS) return { places: hit.v, failed: false };
  let out;
  if (cc === 'fr') {
    out = await _gouvCities(name);
    if (out.failed) out = await _nominatimCities(name, 'fr');
  } else {
    out = await _nominatimCities(name, cc);
  }
  if (!out.failed) {
    if (_ccache.size >= CACHE_MAX) _ccache.delete(_ccache.keys().next().value);
    _ccache.set(key, { t: Date.now(), v: out.places });
  }
  return out;
}

const _resetForTest = () => { _cache.clear(); _pcache.clear(); _ccache.clear(); _chain = Promise.resolve(); _placesPending = 0; };
module.exports = { geocodePostal, locationFromPostal, guessCountry, cleanCode, postalPlaces, cityPlaces, cleanCityName, _resetForTest };
