/**
 * 652 (PAM, 02/12/2026 — ordre de Daniel « corrige tout et build tout ») — OÙ EST CE CODE POSTAL ?
 *
 * Avant : l'écran « Ta demande » de l'app ne montrait qu'une coche verte (contrôle local du format) ; la ville n'était
 * cherchée qu'au moment de publier, et un code inconnu ne se découvrait qu'après l'e-mail et le code. Désormais l'app
 * (et le site, LEO) demande la ville dès que le code est complet et l'affiche sous le champ : « 📍 Ville, Pays ».
 *
 * GET /api/v1/geo/postal?code=<code>&country=<ISO2>   — public, sans compte, aucune donnée personnelle.
 *   200 { ok: true, code, country, places: [{ city, country, lat?, lng? }] }   (plusieurs villes possibles, 8 au plus)
 *   200 { ok: false, reason: 'UNKNOWN' }      code introuvable (pays demandé, puis « ailleurs » comme à la publication)
 *   400 { ok: false, reason: 'INVALID' }      paramètres absents ou illisibles
 *   429 { ok: false, reason: 'TOO_MANY' }     trop d'appels pour cette adresse IP (60 / 10 min)
 *   503 { ok: false, reason: 'UNAVAILABLE' }  source en panne (ou coupe-circuit GEO_POSTAL_652=off) : NE PAS dire
 *                                             « code inconnu », garder le comportement d'avant.
 *
 * Mêmes règles que POST /ad-leads/site (adLeadsSite3110) pour que l'app n'annonce jamais autre chose que ce que la
 * publication fera :
 *   · introuvable dans le pays demandé → cherché dans les 14 pays de l'app SEULEMENT si le code ne peut pas être un
 *     code de ce pays (75025 tapé en France = faute de frappe → « inconnu », pas Plano au Texas) ;
 *   · pays US + code de forme française qui existe aussi en France (92390) → les villes françaises sont ajoutées
 *     à la liste : la personne choisit (cas réel de Maria, 02/12).
 * Les villes sont rangées par pays : celles du pays demandé d'abord.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { postalPlaces, cleanCode } = require('../utils/geocodePostal2310');

const router = express.Router();

const COUNTRIES_652 = ['US', 'FR', 'CA', 'GB', 'DE', 'ES', 'IT', 'NL', 'BE', 'CH', 'PT', 'PL', 'KR', 'JP'];
const FR_RE_652 = /^(0[1-9]|[1-8]\d|9[0-5]|97)\d{3}$/;
const MAX_PLACES_652 = 8;

const limiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: () => Number(process.env.GEO_POSTAL_MAX_652) || 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ ok: false, reason: 'TOO_MANY' }),
});

/** Paramètres lisibles ? { code, country } nettoyés, sinon null. Pure. */
function readParams652(q) {
  const raw = typeof q.code === 'string' ? q.code.trim() : '';
  const cc = typeof q.country === 'string' ? q.country.trim().toUpperCase() : '';
  if (!raw || raw.length > 20 || !/^[0-9A-Za-z \-]+$/.test(raw)) return null;
  if (!/^[A-Z]{2}$/.test(cc)) return null;
  const useful = raw.replace(/[^0-9A-Za-z]/g, '');
  if (useful.length < 3 || useful.length > 10) return null;
  const code = cleanCode(raw);
  if (/^0+$/.test(code)) return null;
  return { code, country: cc };
}

router.get('/', limiter, async (req, res) => {
  const p = readParams652(req.query || {});
  if (!p) return res.status(400).json({ ok: false, reason: 'INVALID' });
  if (String(process.env.GEO_POSTAL_652 || '').trim().toLowerCase() === 'off') {
    return res.status(503).json({ ok: false, reason: 'UNAVAILABLE' });
  }
  try {
    const { code, country } = p;
    let failed = false;
    const home = await postalPlaces(code, country);
    failed = failed || home.failed;
    let places = home.places.map((x) => ({ ...x, country: x.country || country }));
    if (places.length) {
      // Téléphone réglé États-Unis, code qui existe aussi en France : on montre les deux.
      if (country === 'US' && FR_RE_652.test(code) && String(process.env.APP_POSTAL_US_FR_652 || '').trim().toLowerCase() !== 'off') {
        const fr = await postalPlaces(code, 'FR');
        places = places.concat(fr.places);
      }
    } else if (!home.failed) {
      // Inconnu dans le pays demandé : ailleurs, avec la règle de la publication (forme du code).
      const { _abroadAllowed649 } = require('./adLeadsSite3110');
      if (_abroadAllowed649(code, country)) {
        const others = COUNTRIES_652.filter((c) => c !== country).map((c) => c.toLowerCase());
        const abroad = await postalPlaces(code, country, { countries: others });
        failed = failed || abroad.failed;
        places = abroad.places
          .filter((x) => COUNTRIES_652.includes(x.country))
          .sort((a, b) => COUNTRIES_652.indexOf(a.country) - COUNTRIES_652.indexOf(b.country));
      }
    }
    places = places.slice(0, MAX_PLACES_652);
    if (places.length) {
      res.set('Cache-Control', 'public, max-age=3600');
      return res.status(200).json({ ok: true, code, country, places });
    }
    if (failed) return res.status(503).json({ ok: false, reason: 'UNAVAILABLE' });
    res.set('Cache-Control', 'public, max-age=600');
    return res.status(200).json({ ok: false, reason: 'UNKNOWN' });
  } catch (_) {
    return res.status(503).json({ ok: false, reason: 'UNAVAILABLE' });
  }
});

module.exports = router;
module.exports.readParams652 = readParams652;
