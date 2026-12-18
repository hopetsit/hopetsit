'use strict';

/**
 * 667 (17/12/2026, ordre de Daniel : « une garde aux USA se paie toujours en USD, même si un des deux comptes est en
 * euros ; jamais EUR par défaut parce que le compte vient de Google ou d'Apple ») — RÈGLE DE DEVISE, À UN SEUL ENDROIT.
 *
 *   1. la devise est celle du PAYS DE LA GARDE, quand on le connaît (demande : son lieu ; réservation directe « chez le
 *      propriétaire » : le lieu du propriétaire ; « chez le gardien » : celui du gardien) ;
 *   2. sinon, celle du PRESTATAIRE dont le tarif est utilisé ;
 *   3. sans prestataire (estimation, budget d'une demande), celle du propriétaire.
 *
 * Un tarif n'est JAMAIS converti ni ré-étiqueté : si la devise de la garde n'est pas celle du tarif du prestataire,
 * la règle répond `ok: false` (CURRENCY_MISMATCH) et l'appelant refuse avant qu'un prix faux existe.
 * Une devise « EUR » jamais réglée (valeur par défaut) ne compte pas comme un choix : elle est déduite du pays, de
 * l'indicatif ou de la position (applicationCurrency1610.resolveCurrency).
 *
 * Lecture seule : aucun compte, aucune candidature, aucune réservation existante n'est modifié.
 * Coupe-circuit : SERVICE_CURRENCY_667=off → `decide` ne juge plus (les appelants reprennent le contrôle du 16/10).
 */
const { placeTimeZone } = require('./placeTimeZone663');

const enabled = () => !/^(off|0|false|no)$/i.test(String(process.env.SERVICE_CURRENCY_667 || '').trim());

const EURO_ISO = new Set(['AT', 'BE', 'BG', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MC', 'MT', 'NL', 'PT', 'SI', 'SK', 'AD', 'SM', 'VA', 'ME', 'XK', 'GP', 'MQ', 'GF', 'RE', 'YT']);
const ISO_CURRENCY = { US: 'USD', PR: 'USD', GB: 'GBP', UK: 'GBP', CH: 'CHF', LI: 'CHF', KR: 'KRW', JP: 'JPY' };

/** Devise d'un pays ISO-2, ou null si le pays est inconnu ou sa devise non gérée (PL, CA…) : rien n'est inventé. */
const currencyOfCountry = (iso) => {
  const c = String(iso || '').trim().toUpperCase();
  if (ISO_CURRENCY[c]) return ISO_CURRENCY[c];
  return EURO_ISO.has(c) ? 'EUR' : null;
};

const USD_TZ = new Set(['America/New_York', 'America/Detroit', 'America/Chicago', 'America/Menominee', 'America/Denver', 'America/Boise', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'America/Juneau', 'America/Sitka', 'America/Metlakatla', 'America/Yakutat', 'America/Nome', 'America/Adak', 'America/Puerto_Rico', 'Pacific/Honolulu']);
const EUR_TZ = new Set(['Europe/Paris', 'Europe/Berlin', 'Europe/Busingen', 'Europe/Madrid', 'Africa/Ceuta', 'Atlantic/Canary', 'Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores', 'Europe/Rome', 'Europe/Vatican', 'Europe/San_Marino', 'Europe/Amsterdam', 'Europe/Brussels', 'Europe/Luxembourg', 'Europe/Monaco', 'Europe/Andorra', 'Europe/Vienna', 'Europe/Dublin', 'Europe/Helsinki', 'Europe/Mariehamn', 'Europe/Athens', 'Europe/Malta', 'Asia/Nicosia', 'Europe/Tallinn', 'Europe/Riga', 'Europe/Vilnius', 'Europe/Ljubljana', 'Europe/Bratislava', 'Europe/Zagreb', 'Europe/Sofia', 'Europe/Podgorica']);
const OTHER_TZ = { 'Europe/London': 'GBP', 'Europe/Belfast': 'GBP', 'Europe/Jersey': 'GBP', 'Europe/Guernsey': 'GBP', 'Europe/Isle_of_Man': 'GBP', 'Europe/Zurich': 'CHF', 'Europe/Vaduz': 'CHF', 'Asia/Seoul': 'KRW', 'Asia/Tokyo': 'JPY' };

/** Devise d'un point de la carte (table mondiale des fuseaux), ou null : en mer, illisible, devise non gérée. */
const currencyOfPoint = (lat, lng) => {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return null;
  const tz = placeTimeZone(lat, lng);
  if (!tz) return null;
  if (USD_TZ.has(tz) || /^America\/(Indiana|Kentucky|North_Dakota)\//.test(tz)) return 'USD';
  if (EUR_TZ.has(tz)) return 'EUR';
  return OTHER_TZ[tz] || null;
};

/** { lat, lng } d'un lieu : GeoJSON `coordinates` [lng, lat], sinon lat / lng. null si absent ou (0, 0). */
const pointOf = (place) => {
  const p = place || {};
  const ok = (la, ln) => Number.isFinite(la) && Number.isFinite(ln) && !(la === 0 && ln === 0);
  const n = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));
  const c = p.coordinates;
  if (Array.isArray(c) && c.length >= 2 && ok(n(c[1]), n(c[0]))) return { lat: n(c[1]), lng: n(c[0]) };
  const lat = n(p.lat !== undefined ? p.lat : p.latitude);
  const lng = n(p.lng !== undefined ? p.lng : p.longitude);
  return ok(lat, lng) ? { lat, lng } : null;
};

/** Devise du LIEU d'une garde (`location` d'une demande) : sa position, sinon son pays. null si inconnue. */
const currencyOfPlace = (place) => {
  if (!place || typeof place !== 'object') return null;
  const pt = pointOf(place);
  return (pt && currencyOfPoint(pt.lat, pt.lng)) || currencyOfCountry(place.country || place.countryIso) || null;
};

const base1610 = () => require('./applicationCurrency1610');

/** Devise du lieu de vie d'un compte : position, sinon pays / indicatif, sinon devise RÉGLÉE (jamais l'EUR par défaut). */
const currencyOfHome = (doc) => {
  if (!doc) return null;
  const here = currencyOfPlace(doc.location);
  if (here) return here;
  const r = base1610().resolveCurrency(doc);
  return r.via === 'default' ? null : r.currency;
};

/** Devise EFFECTIVE d'un compte : celle de ses tarifs (prestataire) ou de ses achats. Toujours renseignée. */
const currencyOfProfile = (doc) => base1610().resolveCurrency(doc || {}).currency;

/**
 * Un prestataire n'a qu'UNE devise. Les modèles en rangent pourtant une PAR TARIF, « EUR » par défaut
 * (`Sitter.servicePricing.*.currency`, `Walker.walkRates[].currency`) : un gardien en dollars pouvait y garder « EUR ».
 * Aucun calcul ne lit cette devise-là ; à l'affichage elle prend celle du profil. Renvoie des COPIES, rien n'est écrit.
 */
const ratesIn = (value, currency) => {
  const plain = value && typeof value.toObject === 'function' ? value.toObject() : value;
  const one = (r) => {
    const o = r && typeof r.toObject === 'function' ? r.toObject() : r;
    return o && typeof o === 'object' ? { ...o, currency } : o;
  };
  if (Array.isArray(plain)) return Array.from(plain, one);
  if (plain && typeof plain === 'object') return Object.fromEntries(Object.entries(plain).map(([k, r]) => [k, one(r)]));
  return plain;
};

/** Profil prêt à afficher : devise effective, et la même sur chaque tarif rangé dedans. Modifie l'objet reçu (une copie). */
const showOneCurrency = (copy) => {
  if (!copy || typeof copy.currency !== 'string' || !copy.currency) return copy;
  const currency = currencyOfProfile(copy);
  copy.currency = currency;
  if (copy.walkRates) copy.walkRates = ratesIn(copy.walkRates, currency);
  if (copy.servicePricing) copy.servicePricing = ratesIn(copy.servicePricing, currency);
  return copy;
};

/** Où se passe une réservation DIRECTE ? 'owner' | 'provider' | '' (inconnu). */
const directPlaceSide = ({ serviceLocation, houseSittingVenue } = {}) => {
  const v = String(houseSittingVenue || '').trim().toLowerCase();
  const s = String(serviceLocation || '').trim().toLowerCase();
  if (v === 'sitters_home' || s === 'at_sitter') return 'provider';
  if (v === 'owners_home' || s === 'at_owner' || s === 'pickup') return 'owner';
  return '';
};

/**
 * LA règle.
 * @param {{ place?:object|null, owner?:object|null, provider?:object|null, side?:'owner'|'provider'|'' }} p
 *   place : lieu de la demande ; side : sans demande, chez qui se passe la garde.
 * @returns {Promise<{ok:boolean, currency:string, placeCurrency:string|null, providerCurrency:string|null, via:string, reason:string}>}
 */
async function decide({ place = null, owner = null, provider = null, side = '' } = {}, geocode) {
  let placeCurrency = currencyOfPlace(place);
  let via = placeCurrency ? 'place' : '';
  if (!placeCurrency && side === 'owner') {
    placeCurrency = currencyOfHome(owner);
    via = placeCurrency ? 'owner_home' : '';
  }
  if (!provider) {
    const currency = placeCurrency || currencyOfHome(owner) || currencyOfProfile(owner);
    return { ok: true, currency, placeCurrency, providerCurrency: null, via: via || 'owner', reason: 'no_provider' };
  }
  const p = await base1610().resolveCurrencyAsync(provider, geocode);
  const providerCurrency = p.currency;
  if (!placeCurrency) return { ok: true, currency: providerCurrency, placeCurrency: null, providerCurrency, via: 'provider', reason: 'place_unknown' };
  const ok = placeCurrency === providerCurrency;
  return { ok, currency: placeCurrency, placeCurrency, providerCurrency, via, reason: ok ? 'same' : 'mismatch' };
}

module.exports = {
  enabled, decide, currencyOfCountry, currencyOfPoint, currencyOfPlace, currencyOfHome, currencyOfProfile, ratesIn, showOneCurrency, directPlaceSide, pointOf,
};
