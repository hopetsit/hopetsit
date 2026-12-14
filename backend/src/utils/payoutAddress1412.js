'use strict';
/**
 * 14/12/2026 (BOB, accord de Daniel « Oui, corrige ») — PROVINCE du titulaire d'un compte bancaire.
 *
 * Retrait de 10 € refusé en boucle : Airwallex exige `beneficiary.address.state` en Espagne et en Italie
 * (schéma officiel relu en production le 14/12 : codes ISO 3166-2, « ES-A », « IT-RM ») et rien n'était envoyé ;
 * en plus, sans code postal au profil, on déclarait « 28001 » (Madrid) pour un habitant de Pego.
 *
 * Ordre : code postal saisi → ville du profil → position du profil (arrondie à ~1 km, comme reverseCity663).
 * Rien n'est jamais inventé : province introuvable → erreur claire, le retrait reste en attente et réessaie.
 * Autres pays : adresse rendue telle quelle. Banque dans un autre pays que le domicile : vraie adresse du domicile.
 */
const logger = require('./logger');

const UA = 'HoPetSit/23.1 (https://www.hopetsit.com; contact@hopetsit.com)';
const TIMEOUT_MS = 5000;
const GAP_MS = 1100; // Nominatim : 1 requête par seconde au plus
const FIVE_DIGITS = new Set(['ES', 'IT']);
// Pays où Airwallex exige la province / l'État (schémas relus le 14/12).
const NEEDS_STATE = new Set(['ES', 'IT', 'US', 'CA', 'AU']);
const ZIP_RE = /^\d{5}$/;
const ZIP_ANY = /^(?=.*\d)[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/;

// Espagne : les 2 premiers chiffres du code postal SONT la province.
const ES_BY_PREFIX = {
  '01': 'VI', '02': 'AB', '03': 'A', '04': 'AL', '05': 'AV', '06': 'BA', '07': 'PM', '08': 'B', '09': 'BU', 10: 'CC',
  11: 'CA', 12: 'CS', 13: 'CR', 14: 'CO', 15: 'C', 16: 'CU', 17: 'GI', 18: 'GR', 19: 'GU', 20: 'SS',
  21: 'H', 22: 'HU', 23: 'J', 24: 'LE', 25: 'L', 26: 'LO', 27: 'LU', 28: 'M', 29: 'MA', 30: 'MU',
  31: 'NA', 32: 'OR', 33: 'O', 34: 'P', 35: 'GC', 36: 'PO', 37: 'SA', 38: 'TF', 39: 'S', 40: 'SG',
  41: 'SE', 42: 'SO', 43: 'T', 44: 'TE', 45: 'TO', 46: 'V', 47: 'VA', 48: 'BI', 49: 'ZA', 50: 'Z',
  51: 'CE', 52: 'ML',
};
const esProvince = (zip) => (ZIP_RE.test(zip) && ES_BY_PREFIX[zip.slice(0, 2)] ? `ES-${ES_BY_PREFIX[zip.slice(0, 2)]}` : '');

let _fetchImpl = null; // tests
let _lastAt = 0;
let _queue = Promise.resolve();

async function _get(path, params) {
  if (!_fetchImpl && process.env.NODE_ENV === 'test') return null; // jamais de réseau dans les tests
  const url = `https://nominatim.openstreetmap.org/${path}?${new URLSearchParams({ format: 'jsonv2', addressdetails: '1', ...params })}`;
  const run = async () => {
    if (_fetchImpl) return _fetchImpl(url);
    const wait = _lastAt + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    _lastAt = Date.now();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctl.signal });
      if (!r.ok) throw new Error(`http ${r.status}`);
      return await r.json();
    } finally { clearTimeout(timer); }
  };
  const p = _queue.then(run, run);
  _queue = p.catch(() => {});
  try { return await p; } catch (e) {
    logger.warn(`[payoutAddress1412] géocodage indisponible : ${e && e.message ? e.message : e}`);
    return null;
  }
}

/** { postcode, state } d'une réponse Nominatim, ou null si elle n'est pas dans le bon pays / incomplète. Pure. */
function pick(row, cc) {
  const a = (Array.isArray(row) ? row[0] : row) || {};
  const ad = a.address || {};
  if (String(ad.country_code || '').toUpperCase() !== cc) return null;
  const raw = String(ad.postcode || '').trim();
  const postcode = (FIVE_DIGITS.has(cc) ? ZIP_RE : ZIP_ANY).test(raw) ? raw : '';
  if (!NEEDS_STATE.has(cc)) return postcode ? { postcode, state: '' } : null;
  // Espagne, Italie : lvl6 = province, à défaut lvl4 = région (Vallée d'Aoste : IT-23). USA, Canada, Australie : lvl4.
  const levels = FIVE_DIGITS.has(cc) ? ['ISO3166-2-lvl6', 'ISO3166-2-lvl4'] : ['ISO3166-2-lvl4'];
  const iso = levels.map((k) => ad[k]).find((v) => String(v || '').startsWith(`${cc}-`)) || '';
  const state = (cc === 'ES' && esProvince(postcode)) || iso;
  return state ? { postcode, state } : null;
}

const incomplete = (message) => Object.assign(new Error(message), { code: 'PAYOUT_ADDRESS_INCOMPLETE' });

/**
 * → { countryCode, postalCode, state, exact }. `exact` : vraie adresse trouvée, à envoyer telle quelle.
 * Règle de Daniel du 14/12 : « les gens ont le droit d'avoir des comptes en banque ailleurs ». Quand le profil
 * (`residenceCountry`) est dans un autre pays que la banque, c'est l'adresse de RÉSIDENCE qui part, avec son pays.
 */
async function resolvePayoutAddress({ countryCode, city, postalCode, state, coordinates, residenceCountry } = {}) {
  const bankCc = String(countryCode || '').toUpperCase();
  let home = String(residenceCountry || '').trim().toUpperCase();
  if (home === 'UK') home = 'GB';
  const abroad = /^[A-Z]{2}$/.test(home) && home !== bankCc;
  const cc = abroad ? home : bankCc;
  const zip = String(postalCode || '').trim();
  let st = String(state || '').trim().toUpperCase();
  // Même pays, hors Espagne / Italie : rien ne change.
  if (!abroad && !FIVE_DIGITS.has(cc)) return { countryCode: cc, postalCode: zip, state: st, exact: false };
  const out = (p, s) => ({ countryCode: cc, postalCode: p, state: s, exact: true });
  if (!st.startsWith(`${cc}-`)) st = '';
  if ((FIVE_DIGITS.has(cc) ? ZIP_RE : ZIP_ANY).test(zip)) {
    if (!NEEDS_STATE.has(cc)) return out(zip, '');
    if (st) return out(zip, st);
    if (cc === 'ES' && esProvince(zip)) return out(zip, esProvince(zip));
    const byZip = pick(await _get('search', { postalcode: zip, country: cc.toLowerCase(), limit: '1' }), cc);
    if (byZip) return out(zip, byZip.state);
  }
  const name = String(city || '').trim();
  const byCity = name ? pick(await _get('search', { city: name, country: cc.toLowerCase(), limit: '1' }), cc) : null;
  const [lng, lat] = Array.isArray(coordinates) ? coordinates.map(Number) : [];
  const hasPoint = Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
  const byPoint = hasPoint
    ? pick(await _get('reverse', { lat: lat.toFixed(2), lon: lng.toFixed(2), zoom: '16' }), cc) : null;
  // Deux villes du même nom : la position du profil tranche.
  const agree = byCity && (!byPoint || (NEEDS_STATE.has(cc) && byPoint.state === byCity.state));
  const best = [agree ? byCity : null, byPoint, byPoint ? null : byCity].find((x) => x && x.postcode);
  if (best) return out(best.postcode, best.state);
  throw incomplete('Code postal introuvable : le prestataire doit indiquer son code postal dans son profil.');
}

module.exports = {
  resolvePayoutAddress, esProvince, NEEDS_STATE,
  _test: { setFetch(fn) { _fetchImpl = fn; } },
};
