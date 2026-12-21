'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4) — écriture du JOURNAL des décisions d'argent (models/FinanceJournal2112).
 * Jamais bloquant pour l'argent : une ligne de journal qui échoue est signalée au logger, l'opération continue
 * seulement si elle a déjà eu lieu (on ne refait jamais un virement pour écrire un journal).
 * Toute donnée de compte est masquée ici (4 derniers caractères).
 */
const logger = require('../utils/logger');

const maskAccount = (v) => {
  const s = String(v || '').replace(/\s+/g, '');
  if (!s) return '';
  return `••••${s.slice(-4)}`;
};

async function journal(entry) {
  try {
    const J = require('../models/FinanceJournal2112');
    const e = { ...entry };
    if (e.account) { e.accountMasked = maskAccount(e.account); delete e.account; }
    await J.create(e);
  } catch (err) {
    logger.warn(`[financeJournalV4] ligne non écrite (${entry && entry.action}) : ${err.message}`);
  }
}

module.exports = { journal, maskAccount };
