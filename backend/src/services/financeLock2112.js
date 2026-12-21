'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4) — VERROU des opérations d'argent, partagé par toutes les instances du serveur
 * (document Mongo à clé unique). `withFinanceLock(key, fn)` : prend le verrou (attente courte), exécute `fn`, rend le
 * verrou. Un verrou abandonné par un processus mort expire après `ttlMs`.
 *
 * Pourquoi pas une transaction Mongo : la base de test (et un éventuel nœud seul) ne fait pas de transactions ; le
 * verrou + les mises à jour conditionnelles atomiques donnent la même garantie pour CE besoin (un seul calcul de
 * plafond + une seule réservation à la fois, par devise ou par prestataire).
 */
const crypto = require('crypto');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function acquire(key, { ttlMs = 30000, waitMs = 8000 } = {}) {
  const FinanceLock = require('../models/FinanceLock2112');
  const token = crypto.randomBytes(8).toString('hex');
  const deadline = Date.now() + waitMs;
  for (;;) {
    const now = new Date();
    try {
      const got = await FinanceLock.findOneAndUpdate(
        { _id: key, $or: [{ expiresAt: null }, { expiresAt: { $lte: now } }] },
        { $set: { owner: token, expiresAt: new Date(now.getTime() + ttlMs) } },
        { upsert: true, new: true },
      ).lean();
      if (got && got.owner === token) return token;
    } catch (e) {
      // Course sur l'upsert (clé unique) : quelqu'un d'autre détient le verrou.
      if (!(e && (e.code === 11000 || /E11000/.test(String(e.message))))) throw e;
    }
    if (Date.now() > deadline) {
      const err = new Error('Opération d\'argent déjà en cours, réessaie dans un instant.');
      err.code = 'FINANCE_LOCK_BUSY';
      throw err;
    }
    await sleep(40 + Math.floor(Math.random() * 60));
  }
}

async function release(key, token) {
  const FinanceLock = require('../models/FinanceLock2112');
  await FinanceLock.updateOne({ _id: key, owner: token }, { $set: { expiresAt: null, owner: '' } }).catch(() => {});
}

async function withFinanceLock(key, fn, opts) {
  const token = await acquire(key, opts);
  try {
    return await fn();
  } finally {
    await release(key, token);
  }
}

module.exports = { withFinanceLock, acquire, release };
