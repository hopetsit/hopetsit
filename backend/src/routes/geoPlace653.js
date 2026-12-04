/**
 * 653 (04/12/2026 — ordre de Daniel : « faut repenser ce truc code postal ville pays ») — OÙ ES-TU ?
 *
 * Cause du défaut vu par Daniel (capture du 03/12) : l'app envoyait en silence le PAYS DU TÉLÉPHONE. Téléphone en
 * français réglé sur la région « Espagne » + 06700 → « Villanueva de la Serena, Espagne » avec une coche verte, alors
 * que 06700 est Saint-Laurent-du-Var. Le pays n'était ni montré ni modifiable, et « Pas ça ? » ne faisait que
 * resélectionner le code.
 *
 * Désormais la personne CHOISIT son pays (drapeau visible) et tape son code postal OU le nom de sa ville. Cette route
 * cherche UNIQUEMENT dans le pays demandé — plus aucune devinette — et dit à part où le même code existe ailleurs
 * (`elsewhere`), pour proposer « Plutôt en France ? » d'un geste.
 *
 * GET /api/v1/geo/place?q=<code postal ou ville>&country=<ISO2>      — public, sans compte, rien de personnel.
 *   200 { ok: true, kind: 'postal'|'city', q, country,
 *         places:    [{ city, country, lat, lng, postalCode?, postalCodes?, region? }]   (dans le pays demandé, 8 au plus)
 *         elsewhere: [{ city, country, lat, lng, postalCode }] }                          (même code, autres pays ; 'postal' seulement)
 *   200 { ok: false, reason: 'UNKNOWN', kind }     rien dans ce pays NI ailleurs
 *   400 INVALID · 429 TOO_MANY · 503 UNAVAILABLE (source en panne ou coupe-circuit GEO_PLACE_653=off)
 * `kind` : un chiffre dans `q` = code postal, sinon nom de ville.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { postalPlaces, cityPlaces, cleanCode, cleanCityName } = require('../utils/geocodePostal2310');

const router = express.Router();

// Les pays proposés dans l'app et sur le site (ordre = préférence pour `elsewhere`).
const COUNTRIES_653 = ['FR', 'US', 'CA', 'GB', 'DE', 'ES', 'IT', 'NL', 'BE', 'CH', 'PT', 'PL', 'KR', 'JP', 'MC', 'LU', 'IE', 'AT'];
const MAX_653 = 8;

const limiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: () => Number(process.env.GEO_PLACE_MAX_653) || 90,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ ok: false, reason: 'TOO_MANY' }),
});

/** { kind, q, country } nettoyés, sinon null. Pure. */
function readParams653(query) {
  const raw = typeof query.q === 'string' ? query.q.trim() : '';
  const cc = typeof query.country === 'string' ? query.country.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(cc) || !COUNTRIES_653.includes(cc)) return null;
  if (!raw || raw.length > 60) return null;
  if (/\d/.test(raw)) {
    if (raw.length > 20 || !/^[0-9A-Za-z \-]+$/.test(raw)) return null;
    const useful = raw.replace(/[^0-9A-Za-z]/g, '');
    if (useful.length < 3 || useful.length > 10) return null;
    const code = cleanCode(raw);
    if (/^0+$/.test(code)) return null;
    return { kind: 'postal', q: code, country: cc };
  }
  if (/[<>{}\[\]\\/@#$%^&*=+|~`"]/.test(raw)) return null;
  const name = cleanCityName(raw);
  if (name.length < 2) return null;
  return { kind: 'city', q: name, country: cc };
}

/** Recherche stricte (pays demandé seulement) + mêmes codes ailleurs. Sert aussi à la publication (vérification). */
async function lookupPlace653({ kind, q, country }, { withElsewhere = true } = {}) {
  if (kind === 'city') {
    const r = await cityPlaces(q, country);
    return { places: r.places.slice(0, MAX_653), elsewhere: [], failed: r.failed };
  }
  const home = await postalPlaces(q, country);
  const places = home.places.filter((x) => !x.country || x.country === country)
    .map((x) => ({ ...x, country, postalCode: q })).filter((x) => x.lat !== undefined).slice(0, MAX_653);
  let elsewhere = [];
  if (withElsewhere) {
    const others = COUNTRIES_653.filter((c) => c !== country).map((c) => c.toLowerCase());
    const ab = await postalPlaces(q, country, { countries: others });
    // une panne de la recherche « ailleurs » n'empêche jamais de répondre pour le pays demandé
    elsewhere = (ab.places || []).filter((x) => COUNTRIES_653.includes(x.country) && x.country !== country && x.lat !== undefined)
      .sort((a, b) => COUNTRIES_653.indexOf(a.country) - COUNTRIES_653.indexOf(b.country))
      .filter((x, i, arr) => arr.findIndex((y) => y.country === x.country) === i)
      .map((x) => ({ ...x, postalCode: q })).slice(0, 4);
    // (Daniel, 04/12 : « Koszalin, Pologne » proposé pour 75201 = du bruit) — un code tapé existe presque toujours dans
    // un autre pays. On ne garde que nos deux marchés (France, États-Unis) quand le code y existe ; sinon UNE seule piste.
    const main = elsewhere.filter((x) => x.country === 'FR' || x.country === 'US');
    elsewhere = main.length ? main : elsewhere.slice(0, 1);
    if (!places.length && home.failed) return { places, elsewhere, failed: true };
    if (!places.length && !elsewhere.length && ab.failed) return { places, elsewhere, failed: true };
  }
  return { places, elsewhere, failed: home.failed && !places.length };
}

router.get('/', limiter, async (req, res) => {
  const p = readParams653(req.query || {});
  if (!p) return res.status(400).json({ ok: false, reason: 'INVALID' });
  if (String(process.env.GEO_PLACE_653 || '').trim().toLowerCase() === 'off') {
    return res.status(503).json({ ok: false, reason: 'UNAVAILABLE' });
  }
  try {
    const out = await lookupPlace653(p);
    if (out.places.length || out.elsewhere.length) {
      res.set('Cache-Control', 'public, max-age=3600');
      return res.status(200).json({ ok: true, kind: p.kind, q: p.q, country: p.country, places: out.places, elsewhere: out.elsewhere });
    }
    if (out.failed) return res.status(503).json({ ok: false, reason: 'UNAVAILABLE' });
    res.set('Cache-Control', 'public, max-age=600');
    return res.status(200).json({ ok: false, reason: 'UNKNOWN', kind: p.kind });
  } catch (_) {
    return res.status(503).json({ ok: false, reason: 'UNAVAILABLE' });
  }
});

module.exports = router;
module.exports.readParams653 = readParams653;
module.exports.lookupPlace653 = lookupPlace653;
module.exports.COUNTRIES_653 = COUNTRIES_653;
