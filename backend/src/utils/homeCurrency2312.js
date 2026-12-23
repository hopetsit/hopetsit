'use strict';

/**
 * 23/12/2026 (BOB, ordre écrit de Daniel : « Oui, règle tout », après sa question « il faudrait le choix de la devise
 * ou pas ? ») — LA MONNAIE SUIT LE PAYS.
 *
 * Constat du jour (6 vrais profils, dont Rafaella C., gardienne à Paris) : l'app propose la devise d'après la RÉGION du
 * téléphone (consigne de la v540). Un téléphone réglé « États-Unis » chez quelqu'un qui vit à Berlin donne un profil en
 * dollars ; le serveur refuse alors ses candidatures aux demandes en euros (règle 667, voulue), et le choix de devise de
 * « Mes tarifs » ne change pas la devise du profil. La personne est coincée.
 *
 * Règle : quand un client envoie une devise de profil (inscription e-mail, Google, Apple ; mise à jour du profil), et
 * que le LIEU DE VIE du compte dit sans ambiguïté une autre devise, c'est celle du lieu qui est rangée.
 *
 *   Lieu de vie = la POSITION du compte (la ville qu'il a choisie). Le pays (ISO-2) et l'indicatif ne décident jamais
 *   seuls (ils suivent souvent le numéro de téléphone, pas l'endroit où l'on vit) : ils confirment ou ils bloquent.
 *     · position connue, pays connu et d'accord   → ce lieu ;
 *     · position et pays PAS d'accord             → ambigu, on ne touche à rien (« Naples » de Floride placée en Italie,
 *                                                   appareils de relecture de Google : ville européenne, position aux USA) ;
 *     · position connue, pays inconnu             → ce lieu, sauf si l'indicatif téléphonique dit autre chose (ambigu) ;
 *     · pas de position (ou devise du lieu non gérée : Pologne, Canada…) → on ne touche à rien.
 *
 *   Un tarif n'est JAMAIS converti. Si des montants accompagnent la devise (tarifs saisis à l'inscription, tarifs déjà
 *   rangés), on ne change la devise qu'entre monnaies de même ordre de grandeur (EUR, USD, GBP, CHF) : « 25 » saisi à
 *   côté de « $ » devient 25 €, la personne le voit et l'ajuste. Dès qu'un won ou un yen est en jeu (30 000 ₩ ne sont
 *   pas 30 000 €), on ne touche à rien : ces cas se règlent à la main (POST /admin/currency2312, avec un mot à la
 *   personne).
 *
 * Ne lit que ce qu'on lui passe, n'écrit rien, ne lève jamais d'erreur (une inscription ne doit jamais échouer à cause
 * d'elle). Coupe-circuit : HOME_CURRENCY_2312=off → la devise du client est rangée comme avant.
 */
const { SUPPORTED_CURRENCIES } = require('./currency');
const { countryFromDialCode } = require('./countryCurrency');

const cur667 = () => require('./serviceCurrency667');
const enabled = () => !/^(off|0|false|no)$/i.test(String(process.env.HOME_CURRENCY_2312 || '').trim());
const up = (v) => String(v === null || v === undefined ? '' : v).trim().toUpperCase();
const plain = (x) => (x && typeof x.toObject === 'function' ? x.toObject() : x);

/** Monnaies de même ordre de grandeur : changer l'étiquette d'un montant entre elles reste lisible et rattrapable. */
const PARITY = new Set(['EUR', 'USD', 'GBP', 'CHF']);

/** Y a-t-il un montant de tarif (> 0) dans ce profil ou cette charge utile ? */
const RATE_KEYS = ['hourlyRate', 'dailyRate', 'weeklyRate', 'monthlyRate', 'visitRate', 'extraPetRate', 'additionalAnimalFee', 'rate'];
const positive = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0; };
const hasAmounts = (src) => {
  try {
    const o = plain(src);
    if (!o || typeof o !== 'object') return false;
    if (RATE_KEYS.some((k) => positive(o[k]))) return true;
    if (Array.isArray(o.walkRates) && o.walkRates.some((r) => r && (positive(r.basePrice) || positive(r.amount)))) return true;
    const sp = plain(o.servicePricing);
    if (sp && typeof sp === 'object' && Object.values(sp).some((v) => v && typeof v === 'object' && positive(v.basePrice))) return true;
    return false;
  } catch (_) { return false; }
};

/**
 * Devise du lieu de vie, ou null quand elle est inconnue ou ambiguë.
 * @returns {{currency: string|null, reason: string, byPoint: string|null, byCountry: string|null, byDial: string|null}}
 */
const homeOf = (acc) => {
  const a = plain(acc) || {};
  const c = cur667();
  const pt = c.pointOf(plain(a.location));
  const byPoint = pt ? c.currencyOfPoint(pt.lat, pt.lng) : null;
  const iso = up(a.country);
  const byCountry = /^[A-Z]{2}$/.test(iso) ? c.currencyOfCountry(iso) : null;
  const dialIso = countryFromDialCode(a.countryCode);
  const byDial = dialIso ? c.currencyOfCountry(dialIso) : null;
  const out = (currency, reason) => ({ currency, reason, byPoint, byCountry, byDial });
  // Sans position, pas de lieu sûr : le pays d'un compte suit souvent le numéro de téléphone, pas l'endroit où l'on vit.
  if (!byPoint) return out(null, byCountry ? 'no_position' : 'unknown_place');
  if (byCountry) return byPoint === byCountry ? out(byPoint, 'point_and_country') : out(null, 'conflict_point_country');
  if (byDial && byDial !== byPoint) return out(null, 'conflict_dial');
  return out(byPoint, 'point');
};

/**
 * La devise à ranger pour ce compte.
 * @param {object} p
 * @param {string} p.proposed  devise envoyée par le client (ou déduite par l'appelant), déjà validée
 * @param {object} [p.location] position du compte (GeoJSON `coordinates` ou lat / lng)
 * @param {string} [p.country]  pays ISO-2 du compte
 * @param {string} [p.countryCode] indicatif téléphonique
 * @param {boolean} [p.amounts] des tarifs accompagnent cette devise (saisis ou déjà rangés)
 * @param {string} [p.where]    pour le journal du serveur (aucune donnée personnelle)
 * @returns {{currency: string, changed: boolean, reason: string, home: string|null, proposed: string}}
 */
const guard = (args) => {
  const { proposed, location, country, countryCode, amounts = false, where = '' } = (args && typeof args === 'object') ? args : {};
  const p = up(proposed);
  const keep = (reason, home = null) => ({ currency: p, changed: false, reason, home, proposed: p });
  try {
    if (!enabled()) return keep('off');
    if (!SUPPORTED_CURRENCIES.includes(p)) return keep('no_proposal');
    const h = homeOf({ location, country, countryCode });
    if (!h.currency) return keep(h.reason);
    if (!SUPPORTED_CURRENCIES.includes(h.currency)) return keep('home_not_supported', h.currency);
    if (h.currency === p) return keep('same', h.currency);
    if (amounts && !(PARITY.has(p) && PARITY.has(h.currency))) {
      try { require('./logger').warn(`[homeCurrency2312] ${where || '?'} : ${p} gardé, lieu ${h.currency} (${h.reason}) — des tarifs sont saisis et les deux monnaies ne sont pas comparables : à régler à la main`); } catch (_) { /* journal seulement */ }
      return keep('amounts_not_comparable', h.currency);
    }
    try { require('./logger').info(`[homeCurrency2312] ${where || '?'} : ${p} → ${h.currency} (${h.reason}${amounts ? ', tarifs non convertis' : ''})`); } catch (_) { /* journal seulement */ }
    return { currency: h.currency, changed: true, reason: h.reason, home: h.currency, proposed: p };
  } catch (_) {
    return keep('error');
  }
};

module.exports = { enabled, guard, homeOf, hasAmounts, PARITY };
