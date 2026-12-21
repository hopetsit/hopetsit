'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4) — INTERRUPTEUR des changements d'argent V4. ÉTEINT PAR DÉFAUT.
 *
 * FINANCE_V4=on (Render) allume, en une fois :
 *   · retrait société : nouveau plafond (services/companyCapV4 + financeLedgerV4), verrou, réservation atomique avant
 *     l'appel à Airwallex, clé d'idempotence persistée (services/companyWithdrawalV4) ;
 *   · retraits prestataires : clé d'idempotence de la demande, montant en unités mineures exactes, devise vérifiée ;
 *     virement avec request_id Airwallex persisté avant l'appel, statut incertain interrogé avant tout nouvel envoi ;
 *   · notifications / synchronisation : transitions dans l'ordre seulement (services/withdrawalTransitionsV4).
 * Éteint : comportement d'avant, inchangé. Les routes de LECTURE (/admin/finance-v4/*) marchent dans les deux cas,
 * ce qui permet de rapprocher les chiffres AVANT d'allumer.
 */
const isOn = () => /^(on|1|true|yes)$/i.test(String(process.env.FINANCE_V4 || '').trim());

module.exports = { isOn };
