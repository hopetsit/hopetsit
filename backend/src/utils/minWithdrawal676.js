'use strict';

/**
 * 676 (01/01/2027, décision de Daniel : « l'équivalent de 5 € » dans chaque monnaie) — MINIMUM DE RETRAIT.
 *
 * 5 € × taux BCE du 31/12/2026, arrondi au plus proche montant rond (1 pour $, £ et CHF ; 100 pour le yen ; 1 000 pour
 * le won). Valeurs FIXES, sans taux en direct : un minimum qui bouge chaque jour serait incompréhensible.
 *   USD 1,0585 → 5,29 · GBP 0,8330 → 4,17 · CHF 0,9209 → 4,60 · JPY 172,11 → 861 · KRW 1406,06 → 7030
 * CAD, AUD et PLN ne sont pas gérées aujourd'hui (utils/currency, SUPPORTED_CURRENCIES) : elles sont prêtes, pour ne
 * jamais retomber sur « 5 » le jour où elles le seront.
 */
const MIN_BY_CURRENCY = Object.freeze({
  EUR: 5, USD: 5, GBP: 4, CHF: 5, JPY: 900, KRW: 7000, CAD: 8, AUD: 8, PLN: 20,
});

/** Minimum de retrait dans cette monnaie (unités majeures). Monnaie vide ou inconnue : celui de l'euro. */
const minWithdrawalFor = (currency) => MIN_BY_CURRENCY[String(currency || 'EUR').trim().toUpperCase()] || MIN_BY_CURRENCY.EUR;

module.exports = { MIN_BY_CURRENCY, minWithdrawalFor };
