'use strict';

/**
 * 667 (17/12/2026) — DOUBLE APPUI SUR « CHOISIR », « RÉSERVER », « POSTULER ».
 *
 * Mesuré au banc : deux appuis simultanés sur « Choisir » lisaient tous deux « en attente » et créaient DEUX réservations,
 * avec DEUX intentions de paiement — deux débits possibles pour la même garde. Même course possible sur une réservation
 * directe et sur une candidature (la recherche de doublon lit avant que l'autre appel ait écrit).
 *
 * `once(clé, fn)` fait passer les appels de même clé l'un APRÈS l'autre (verrou en base, valable entre plusieurs serveurs).
 * Le second trouve alors le travail du premier et renvoie la même réservation. Base indisponible → on continue sans verrou,
 * comme avant. Coupe-circuit : ACTION_LOCK_667=off.
 */
const crypto = require('crypto');
const mongoose = require('mongoose');
const logger = require('./logger');

const STALE_MS = 60 * 1000;
const POLL_MS = 100;
const enabled = () => !/^(off|0|false|no)$/i.test(String(process.env.ACTION_LOCK_667 || '').trim());
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** Jeton (verrou pris), null (toujours tenu par un autre après l'attente) ou '' (verrou impossible : on continue). */
async function acquire(key, { waitMs = 15000 } = {}) {
  if (!enabled() || mongoose.connection.readyState !== 1) return '';
  const Model = require('../models/ActionLock667');
  const token = crypto.randomBytes(8).toString('hex');
  const until = Date.now() + waitMs;
  for (;;) {
    try {
      await Model.collection.insertOne({ _id: key, token, at: new Date() }); // eslint-disable-line no-await-in-loop
      return token;
    } catch (e) {
      if (!e || e.code !== 11000) {
        logger.warn(`[actionLock667] ${key} : ${e && e.message ? e.message : e} → sans verrou`);
        return '';
      }
    }
    try {
      // eslint-disable-next-line no-await-in-loop
      const w = await Model.collection.updateOne({ _id: key, at: { $lt: new Date(Date.now() - STALE_MS) } }, { $set: { token, at: new Date() } });
      if (w.modifiedCount) return token;
    } catch (_) { return ''; }
    if (Date.now() >= until) return null;
    await sleep(POLL_MS); // eslint-disable-line no-await-in-loop
  }
}

async function release(key, token) {
  if (!token) return;
  try { await require('../models/ActionLock667').collection.deleteOne({ _id: key, token }); } catch (_) { /* périmé tout seul */ }
}

/** Exécute `fn` seul pour cette clé. `busy` : réponse quand un autre appel tient toujours le verrou. */
async function once(key, fn, busy) {
  const token = await acquire(key);
  if (token === null) return busy();
  try { return await fn(); } finally { await release(key, token); }
}

const busyResponse = (res) => () => res.status(409).json({ error: 'This action is already in progress. Please try again in a few seconds.', code: 'ACTION_BUSY' });

module.exports = { enabled, acquire, release, once, busyResponse, STALE_MS };
