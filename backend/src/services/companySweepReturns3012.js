'use strict';

/**
 * 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige ») — RETRAITS SOCIÉTÉ REVENUS SUR LE MÊME COMPTE.
 *
 * Constat (relevé Airwallex lu le 30/12, onglets « Transactions » et « Deposits ») : les 7 retraits société faits de
 * juin à décembre 2026, 55 € en tout, sont partis vers le bénéficiaire « HoPetSit company sweep », dont l'IBAN est celui
 * du compte Airwallex des paiements LUI-MÊME. Chacun y est revenu le jour même. Le registre les comptait comme de l'argent
 * sorti : les bénéfices de Daniel devenaient négatifs et le plafond de retrait restait à 0.
 *
 * Règle : un retrait de cette liste, terminé et du bon montant, n'est PAS un retrait. Seuls ses frais ont vraiment quitté
 * le compte (virement + dépôt, 18,76 € en tout) : ils comptent dans les corrections.
 * La liste est FERMÉE et vérifiée ligne à ligne : un nouveau retrait n'y entre jamais tout seul. Rien n'est écrit en base.
 * Coupe-circuit sans republier : SWEEP_RETURNS_3012=off (compte comme avant).
 */
const RETURNED = new Map([ // identifiant du virement Airwallex → montant et frais, en centimes d'euro
  ['26136a95-e0bf-4e08-bea0-4347fbe3a200', { amountMinor: 1000, feeMinor: 263 }], // 08/06 : 2,60 + 0,03
  ['5ff44a1a-ace3-4015-9da0-b52f49903871', { amountMinor: 400, feeMinor: 260 }], //  12/06 : 2,59 + 0,01
  ['66096e51-2d14-45a5-a013-de9825e86e3d', { amountMinor: 300, feeMinor: 264 }], //  02/07 : 2,63 + 0,01
  ['86222f80-2b1c-45f4-96aa-ac4803a8815b', { amountMinor: 900, feeMinor: 266 }], //  22/07 : 2,63 + 0,03
  ['1323a6f3-fdc9-4f05-8707-6d320cee00d5', { amountMinor: 100, feeMinor: 260 }], //  13/08 : 2,60
  ['8f9ff208-28d5-4024-b79f-842251215422', { amountMinor: 1400, feeMinor: 280 }], // 08/12 : 2,76 + 0,04
  ['4d3dec00-f8a6-4d01-a707-dc85de028fc2', { amountMinor: 1400, feeMinor: 283 }], // 13/12 : 2,79 + 0,04
]);

const enabled = (env = process.env) => String(env.SWEEP_RETURNS_3012 || '').trim().toLowerCase() !== 'off';

/** Ce retrait est-il revenu sur le même compte ? @returns {null | { amountMinor:number, feeMinor:number }} */
function returnedSweep(sweep, env = process.env) {
  if (!enabled(env) || !sweep || sweep.status !== 'completed') return null;
  const known = RETURNED.get(String(sweep.payoutId || '').trim());
  if (!known || String(sweep.currency || '').toUpperCase() !== 'EUR') return null;
  const minor = Number.isSafeInteger(sweep.amountMinor) ? sweep.amountMinor : Math.round(Number(sweep.amount) * 100);
  return minor === known.amountMinor ? { ...known } : null;
}

module.exports = { returnedSweep, enabled, RETURNED };
