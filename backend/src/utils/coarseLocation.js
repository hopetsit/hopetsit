/**
 * 22/09/2026 — FLOUTAGE DES POSITIONS, une seule implémentation.
 *
 * La couche monde de la PawMap arrondit volontairement la position des membres
 * à ~1 km avant de la servir (v550) : c'est la règle du produit. Mais les
 * fiches publiques `GET /sitters/:id` et `GET /walkers/:id` la contournaient et
 * renvoyaient les coordonnées EXACTES — donc, en pratique, le domicile du
 * prestataire — à quiconque possède l'identifiant. Découvert le 22/09 en
 * préparant le lien de profil partageable.
 *
 * Ce module porte désormais la fonction unique. Le code vient de
 * friendRoutes.js (v550), inchangé, pour que les deux usages ne divergent pas.
 *
 * Erreur maximale : ≈ 0,95 km (grille, attraction vers le centre-ville et décalage ±0,2 km ; mesurée par ZOE le 01/12).
 */

const WORLD_APPROX_KM = 1; // rayon d'imprécision annoncé aux clients
const KM_PER_DEG_LAT = 111.32;

/**
 * Hash stable → décalage déterministe borné à ±0,2 km sur chaque axe. Il ne
 * sert qu'à ne pas empiler deux membres sur le même nœud de grille : la
 * confidentialité vient de l'arrondi (irréversible), pas du décalage.
 */
function jitterKm(idStr) {
  let h = 0;
  for (let i = 0; i < idStr.length; i += 1) h = (h * 31 + idStr.charCodeAt(i)) | 0;
  // 01/12 (build 651, ZOE) — brassage final (murmur3 fmix32). Sans lui, deux comptes créés l'un après l'autre
  // (identifiants Mongo qui ne diffèrent que par les derniers caractères) recevaient un décalage presque
  // identique : 4 m d'écart, pastille « 2 » impossible à séparer même au zoom maximum.
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  const a = ((h & 0xffff) / 0xffff - 0.5) * 0.4;
  const b = (((h >> 16) & 0xffff) / 0xffff - 0.5) * 0.4;
  return [a, b];
}

/** Renvoie [lng, lat] flouté. */
function blurLngLat(lat, lng, idStr) {
  const stepLat = WORLD_APPROX_KM / KM_PER_DEG_LAT;
  // ZOE 06/12 (contrôle 655d) — P1 : le cosinus était pris sur la latitude EXACTE. La largeur de la case en
  // longitude (et le décalage) en dépendaient donc continûment : depuis le point flouté et l'id (hash public),
  // on retrouvait la latitude EXACTE à 6 m près (médiane, max 12 m, 1 987 cas sur 2 000). Le cosinus est
  // maintenant celui de la latitude ARRONDIE à la grille : la sortie ne dépend plus que de la case.
  const gLat = Math.round(lat / stepLat) * stepLat;
  const cosLat = Math.max(0.05, Math.cos((gLat * Math.PI) / 180));
  const stepLng = WORLD_APPROX_KM / (KM_PER_DEG_LAT * cosLat);
  const [kLng, kLat] = jitterKm(String(idStr || ''));
  const outLat = gLat + kLat / KM_PER_DEG_LAT;
  const outLng = Math.round(lng / stepLng) * stepLng
    + kLng / (KM_PER_DEG_LAT * cosLat);
  return [Math.round(outLng * 1e5) / 1e5, Math.round(outLat * 1e5) / 1e5];
}

/**
 * Floute le bloc `location` d'une fiche publique. Ne touche à rien quand le
 * lecteur est la personne elle-même, ni quand il n'y a pas de coordonnées.
 *
 * @param {object|null} location bloc { coordinates:[lng,lat], city, ... }
 * @param {string} idStr identifiant de la fiche (décalage déterministe)
 * @param {boolean} isSelf le lecteur est-il cette personne ?
 */
// 655 (05/12/2026) — P1 vie privée : l'ancienne version faisait
// `{ ...location, coordinates: flouté }` et gardait donc `lat` / `lng` EXACTS
// (posés par formatLocationForResponse) : GET /walkers/:id, public, servait le
// point exact de 15 fiches sur 15. Désormais, dès qu'il y a un point à flouter,
// on renvoie une LISTE BLANCHE : coordonnées, lat et lng prennent tous la même
// valeur floutée, et seuls des champs qui ne situent personne sont recopiés
// (ville, type de position, état du partage). Tout autre champ — adresse, code
// postal, `geo`, horodatages… — est laissé de côté.
// Le point se lit dans `coordinates` [lng, lat] ou, à défaut, dans `lat` / `lng`.
const SAFE_LOCATION_KEYS_655 = ['type', 'city', 'locationType', 'liveShareActive'];

function _pointOf655(location) {
  const c = location.coordinates;
  if (Array.isArray(c) && c.length >= 2) {
    const lng = Number(c[0]);
    const lat = Number(c[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) return { lat, lng };
  }
  if (location.lat != null && location.lng != null) {
    const lat = Number(location.lat);
    const lng = Number(location.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) return { lat, lng };
  }
  return null;
}

function coarsenLocation(location, idStr, isSelf) {
  if (isSelf || !location || typeof location !== 'object') return location;
  const p = _pointOf655(location);
  if (!p) return location; // aucun point exploitable : rien à protéger
  const blurred = blurLngLat(p.lat, p.lng, idStr);
  const out = {};
  for (const k of SAFE_LOCATION_KEYS_655) {
    if (location[k] !== undefined) out[k] = location[k];
  }
  out.coordinates = blurred;
  out.lng = blurred[0];
  out.lat = blurred[1];
  out.approxKm = WORLD_APPROX_KM;
  return out;
}


/**
 * 0611 (BOB) — ANNEAU AUTOUR D'UN CENTRE-VILLE. Rayon 0,3 à 1 km et angle tirés
 * d'un hash stable de l'identifiant : deux membres « au centre de Paris » ne
 * tombent plus au même endroit, et le point reste dans l'imprécision annoncée
 * (WORLD_APPROX_KM). Renvoie [lng, lat].
 */
const SPREAD_MIN_KM = 0.3;
const SPREAD_MAX_KM = 1.0;
function spreadAroundCenter(lat, lng, idStr) {
  const [a, b] = jitterKm(`${idStr}|ring`); // deux uniformes dans [-0,2 ; 0,2]
  const u1 = a / 0.4 + 0.5;
  const u2 = b / 0.4 + 0.5;
  const r = SPREAD_MIN_KM + (SPREAD_MAX_KM - SPREAD_MIN_KM) * u1;
  const theta = 2 * Math.PI * u2;
  const cosLat = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  const outLat = lat + (r * Math.sin(theta)) / KM_PER_DEG_LAT;
  const outLng = lng + (r * Math.cos(theta)) / (KM_PER_DEG_LAT * cosLat);
  return [Math.round(outLng * 1e5) / 1e5, Math.round(outLat * 1e5) / 1e5];
}

/**
 * 0611 — position « bidon » de l'émulateur Android (Googleplex, Mountain View) :
 * 19 profils en base, dont 14 déclarés à Paris, y étaient posés. Pour un profil
 * dont la ville n'est pas Mountain View, cette position ne vaut rien.
 */
function isEmulatorDefault(lat, lng, city) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat - 37.422) > 0.01 || Math.abs(lng + 122.084) > 0.01) return false;
  return !/mountain\s*view/i.test(String(city || ''));
}

/**
 * v585 (25/09) — Daniel : « regarde, il est dans l'eau ». Un point flouté
 * pouvait tomber en mer (membre sur la côte : l'arrondi à 1 km + le décalage
 * partaient au large). Quand on connaît le centre de la ville du membre
 * (`anchor`), on part du nœud de grille (irréversible, donc toujours privé) et
 * on le rapproche du centre-ville d'au plus 0,8 km : le point glisse vers
 * l'intérieur des terres au lieu de s'en éloigner. Plus près du centre que
 * 1 km → le centre-ville lui-même (+ petit décalage stable).
 * Sans `anchor`, comportement inchangé (`blurLngLat`).
 */
function blurTowardAnchor(lat, lng, idStr, anchor) {
  if (!anchor || !Number.isFinite(anchor.lat) || !Number.isFinite(anchor.lng)) {
    return blurLngLat(lat, lng, idStr);
  }
  const cosLat = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  const toKm = (dLat, dLng) => [dLat * KM_PER_DEG_LAT, dLng * KM_PER_DEG_LAT * cosLat];
  const [kx, ky] = jitterKm(String(idStr || ''));
  const [dyC, dxC] = toKm(anchor.lat - lat, anchor.lng - lng);
  const distCenter = Math.hypot(dyC, dxC);
  // Loin de toute ville connue (> 30 km) : l'ancre ne veut rien dire ici.
  if (distCenter > 30) return blurLngLat(lat, lng, idStr);
  let outLat;
  let outLng;
  if (distCenter <= 1) {
    // 0611 (BOB) — Daniel : « 29 profils à cet endroit, à Paris aussi ». Les
    // profils posés au CENTRE-VILLE (position tirée de la ville, 616) se
    // retrouvaient tous à ±50 m du même point : la carte les empilait. Anneau
    // déterministe autour du centre (0,3 à 1 km) : toujours flou, jamais empilé.
    return spreadAroundCenter(anchor.lat, anchor.lng, idStr);
  } else {
    const stepLat = WORLD_APPROX_KM / KM_PER_DEG_LAT;
    const stepLng = WORLD_APPROX_KM / (KM_PER_DEG_LAT * cosLat);
    const gLat = Math.round(lat / stepLat) * stepLat;
    const gLng = Math.round(lng / stepLng) * stepLng;
    const [dy, dx] = toKm(anchor.lat - gLat, anchor.lng - gLng);
    const d = Math.hypot(dy, dx);
    const move = Math.min(0.8, d);
    const f = d > 0 ? move / d : 0;
    // 0611 — décalage plein (±0,2 km, comme blurLngLat) : plusieurs membres du
    // même nœud de grille ne se superposent plus (±0,05 km les empilait).
    outLat = gLat + (dy * f + ky) / KM_PER_DEG_LAT;
    outLng = gLng + (dx * f + kx) / (KM_PER_DEG_LAT * cosLat);
  }
  return [Math.round(outLng * 1e5) / 1e5, Math.round(outLat * 1e5) / 1e5];
}

// 655 — P1 : une distance EXACTE au mètre, servie depuis trois points de recherche,
// suffit à retrouver le domicile (trilatération). Quand la fiche est floutée, la
// distance publique est recalculée sur le point AFFICHÉ (flouté ou PawSpot choisi
// par la personne) ; pour soi-même et ses amis, la distance exacte reste.
function publicDistanceMeters(searchLat, searchLng, shownCoords, exactMeters, isBlurred) {
  if (!isBlurred) return exactMeters;
  if (!Array.isArray(shownCoords) || shownCoords.length < 2) return null;
  const lng = Number(shownCoords[0]);
  const lat = Number(shownCoords[1]);
  const sLat = Number(searchLat);
  const sLng = Number(searchLng);
  if (![lat, lng, sLat, sLng].every(Number.isFinite)) return null;
  const { haversineKm } = require('./searchRadius');
  return Math.round(haversineKm(sLat, sLng, lat, lng) * 1000);
}

// ZOE (05/12/2026) — ORACLE DU RAYON. Flouter le point affiché ne suffit pas tant que
// le FILTRE « dans le rayon » et l'ORDRE des résultats se calculent sur le domicile
// exact : un visiteur sans compte cherchait le plus petit rayon où la personne apparaît,
// depuis 3 centres, et retrouvait le domicile à 1 m près en ~45 requêtes
// (tests/zoe655ViePrivee.test.js, A2). Règle : pour un lecteur qui n'est ni la personne
// ni son ami, la présence dans le rayon et l'ordre se jugent sur le point AFFICHÉ.
// La requête géographique est donc élargie de cette marge (> erreur max du floutage,
// ≈ 1 km), puis chaque fiche floutée est gardée seulement si son point affiché est dans
// le rayon demandé.
const QUERY_MARGIN_M_655 = 2000;

/**
 * Garder une fiche dans une réponse « dans un rayon de R » ?
 * @param {number|null} shownMeters distance centre → point AFFICHÉ (null = pas de point)
 * @param {number|null} exactMeters distance centre → position exacte
 * @param {boolean} isBlurred la fiche est floutée pour ce lecteur
 * @param {number} radiusMeters rayon demandé
 */
function keepInRadius655(shownMeters, exactMeters, isBlurred, radiusMeters) {
  if (!Number.isFinite(Number(radiusMeters))) return true;
  const m = isBlurred ? shownMeters : exactMeters;
  if (m === null || m === undefined || !Number.isFinite(Number(m))) return true; // sans point : rien à juger
  return Number(m) <= Number(radiusMeters) + 1; // borne inclusive (1 m), comme searchRadius.withinRadiusKm
}

/** Tri stable par distance publique croissante (sans distance en dernier). */
function byPublicDistance655(a, b) {
  const da = typeof a.distanceInMeters === 'number' ? a.distanceInMeters : Infinity;
  const db = typeof b.distanceInMeters === 'number' ? b.distanceInMeters : Infinity;
  return da - db;
}

module.exports = { QUERY_MARGIN_M_655, keepInRadius655, byPublicDistance655, WORLD_APPROX_KM, KM_PER_DEG_LAT, jitterKm, blurLngLat, blurTowardAnchor, coarsenLocation, publicDistanceMeters, spreadAroundCenter, isEmulatorDefault, SPREAD_MIN_KM, SPREAD_MAX_KM };
