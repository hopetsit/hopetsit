'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4 — refonte_v4/02-FINANCES.md « Retrait de la société ») — PLAFOND DU RETRAIT
 * SOCIÉTÉ, règle PURE, en unités mineures entières (BigInt pour les soustractions).
 *
 *   gains restants  = commissions + identités + boutique − corrections − déjà retiré − engagé
 *   trésorerie libre = réglé (banque) − dû aux pros (disponible + réservé) − prestations bloquées − autres engagements
 *                      − engagé (les retraits société engagés figurent encore dans le solde de départ)
 *   plafond          = max(0, min(gains restants, trésorerie libre))
 *
 * Données incertaines (non rapproché, frais inconnus, solde pas récent, devise du compte ≠ devise demandée, montant
 * absent, négatif ou non entier) → null = « À vérifier », retrait désactivé.
 *
 * C'est la MÊME formule que refonte_v4/tests/disponible.cjs (qui importe désormais cette fonction et la compare à
 * l'implémentation de référence du kit) : tests/companyCapV4.test.js rejoue ses 14 cas.
 */

const KEYS = ['commissions', 'identites', 'boutique', 'corrections', 'retire', 'engage', 'banque', 'pros', 'bloque', 'reserves'];

function plafond(x) {
  if (!x || x.rapproche !== true || x.fraisConnus !== true || x.recent !== true || !x.devise || x.devise !== x.deviseBanque) return null;
  if (KEYS.some((k) => !Number.isSafeInteger(x[k]) || x[k] < 0)) return null;
  const [c, i, b, a, r, e, t, p, l, s] = KEYS.map((k) => BigInt(x[k]));
  const gains = c + i + b - a - r - e;
  const libre = t - p - l - s - e;
  return Number(gains <= 0n || libre <= 0n ? 0n : gains < libre ? gains : libre);
}

/** Même calcul, avec le détail des deux branches (affichage « pourquoi ce plafond »). */
function plafondDetail(x) {
  const cap = plafond(x);
  if (cap === null) {
    const why = [];
    if (!x || x.rapproche !== true) why.push('non_rapproche');
    if (!x || x.fraisConnus !== true) why.push('frais_inconnus');
    if (!x || x.recent !== true) why.push('solde_pas_recent');
    if (!x || !x.devise || x.devise !== x.deviseBanque) why.push('devise');
    if (x && KEYS.some((k) => !Number.isSafeInteger(x[k]) || x[k] < 0)) why.push('montant_invalide');
    return { cap: null, state: 'a_verifier', why, gainsMinor: null, freeMinor: null };
  }
  const g = x.commissions + x.identites + x.boutique - x.corrections - x.retire - x.engage;
  const f = x.banque - x.pros - x.bloque - x.reserves - x.engage;
  return {
    cap,
    state: 'ok',
    why: [],
    gainsMinor: g,
    freeMinor: f,
    limitedBy: cap === 0 ? (g <= 0 ? 'gains' : 'tresorerie') : (g <= f ? 'gains' : 'tresorerie'),
    excessMinor: Math.max(0, f - Math.max(0, g)), // trésorerie libre au-delà des gains : reste hors retrait
  };
}

module.exports = { plafond, plafondDetail, KEYS };
