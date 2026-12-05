'use strict';

/**
 * 607b (ZOE, 01/10/2026) — listes PUBLIQUES `GET /sitters` et `GET /walkers`
 * (sans connexion, aussi lues par le site et le mode invité).
 *
 * Mesuré le 01/10 en base de test : ces deux listes renvoyaient encore le NOM
 * COMPLET et la position EXACTE (lat/lng + coordinates, donc le domicile, ou
 * la position en direct pendant un partage), alors que la fiche
 * `GET /sitters/:id` et `GET /sitters|walkers/nearby` appliquent déjà les deux
 * règles : prénom + initiale (28/09) et position floutée à ~1 km (22/09),
 * position de PROFIL hors direct (v585). Même règle ici, mêmes fonctions.
 */
const { applyPublicName } = require('./publicName2809');
const { coarsenLocation } = require('./coarseLocation');
const { displayLocationOf } = require('./personMapPosition');

/**
 * @param {object} raw  document d'origine (mongoose ou lean)
 * @param {object} safe sortie de sanitizeUser (modifiée sur place et rendue)
 */
function toPublicListEntry(raw, safe) {
  if (!safe) return safe;
  applyPublicName(safe);
  // 02/10 (NEO) — jamais une « ville » qui est un e-mail, un lien ou un numéro.
  require('./publicCity607').scrubCities(safe);
  const plain = raw && typeof raw.toObject === 'function' ? raw.toObject() : raw;
  const shown = displayLocationOf(plain || {});
  const c = shown && Array.isArray(shown.coordinates) ? shown.coordinates : null;
  const id = String((plain && plain._id) || safe.id || '');
  // 655 — P1 : le bloc entier passe par coarsenLocation (liste blanche) ; plus de
  // `...safe.location` qui recopiait tout champ exact. Sans point « affiché »,
  // la position de sanitizeUser (lat / lng) est floutée elle aussi.
  const base = safe.location && typeof safe.location === 'object' ? safe.location : {};
  const src = c && c.length >= 2 ? { ...base, coordinates: c } : base;
  const blurred = coarsenLocation(src, id, false);
  if (blurred && blurred.approxKm) {
    safe.location = blurred;
  }
  return safe;
}

module.exports = { toPublicListEntry };
