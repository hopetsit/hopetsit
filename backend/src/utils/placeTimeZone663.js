'use strict';

/**
 * 663 (BOB, contrôle de ZOE du 12/12 — G6) — VRAI FUSEAU HORAIRE D'UN LIEU, PARTOUT DANS LE MONDE.
 *
 * Avant : `plushService607.timeZoneFor` ne connaissait que l'Europe (3 fuseaux) et l'Amérique du Nord (4) ; ailleurs
 * → inconnu → Europe/Paris. Mesuré par ZOE : à Séoul et Tokyo (deux de nos pôles), le push disait « demain 2 h 30 »
 * pour une promenade à 10 h 30 ; aux Canaries 11 h 30, et une demande « jour seul + heure » dans 40 min y était
 * refusée START_IN_PAST. Autre erreur trouvée en relisant : tout ce qui est à l'ouest de 5,5° O était « Londres »,
 * donc Séville, Vigo et toute la Galice avaient une heure de retard.
 *
 * Ici : table mondiale `@photostructure/tz-lookup` (CC0, aucune dépendance, aucune requête réseau). Si le module
 * manque ou échoue, on retombe sur l'ancienne fonction — jamais d'exception. `timeZoneFor` reste inchangée pour ses
 * autres usages (devise déduite des coordonnées, peluches de la PawMap). PLACE_TZ_663=off → ancienne fonction.
 */

let lookup = null;
let lookupTried = false;
const loadLookup = () => {
  if (lookupTried) return lookup;
  lookupTried = true;
  try {
    // eslint-disable-next-line global-require, import/no-extraneous-dependencies
    const mod = require('@photostructure/tz-lookup');
    lookup = typeof mod === 'function' ? mod : (mod && typeof mod.default === 'function' ? mod.default : null);
  } catch (_) {
    lookup = null;
  }
  return lookup;
};

const enabled = () => String(process.env.PLACE_TZ_663 || '').toLowerCase() !== 'off';

const validTz = (tz) => {
  if (typeof tz !== 'string' || !tz.trim()) return null;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz.trim() }).format(new Date(0));
    return tz.trim();
  } catch (_) {
    return null;
  }
};

const legacy = (lat, lng) => {
  try {
    return require('../services/plushService607').timeZoneFor(lat, lng);
  } catch (_) {
    return null;
  }
};

/**
 * Fuseau IANA du lieu (« Europe/Madrid », « Asia/Seoul »…), ou null si les coordonnées sont illisibles.
 * (0, 0) n'est pas un lieu : null.
 */
function placeTimeZone(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) return null;
  if (la === 0 && ln === 0) return null;
  if (enabled()) {
    const fn = loadLookup();
    if (fn) {
      try {
        const tz = validTz(fn(la, ln));
        // En pleine mer la table répond « Etc/GMT±N » : ce n'est pas un lieu habité → inconnu, comme avant
        // (le fuseau vient alors du pays du compte, sinon de Paris).
        if (tz && !/^Etc\//.test(tz)) return tz;
        if (tz) return legacy(la, ln);
      } catch (_) { /* repli ci-dessous */ }
    }
  }
  return legacy(la, ln);
}

module.exports = { placeTimeZone };
