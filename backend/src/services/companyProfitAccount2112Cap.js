'use strict';

/**
 * 21/12/2026 (FLO) — adapte le résultat de companyBalance2112.loadCompanyBalance (montants en unités majeures, par
 * devise) au format du plafond de companyWithdrawalV4 : { currencies: [{ currency, capMinor, why }] }.
 * Arrondi VERS LE BAS au centime (jamais un centime de plus que le retirable). Une ligne sans montant lisible = 0.
 */
const DECIMALS = { JPY: 0, KRW: 0 };

function capFromCompanyBalance(balance) {
  const rows = (balance && Array.isArray(balance.currencies)) ? balance.currencies : [];
  return {
    source: 'companyBalance2112',
    currencies: rows.map((r) => {
      const cur = String(r.currency || '').toUpperCase();
      const d = DECIMALS[cur] === undefined ? 2 : DECIMALS[cur];
      const w = Number(r.withdrawable);
      const capMinor = Number.isFinite(w) && w > 0 ? Math.floor(Math.round(w * 10 ** d * 1000) / 1000) : 0;
      return { currency: cur, capMinor, why: [] };
    }),
  };
}

module.exports = { capFromCompanyBalance };
