'use strict';

/**
 * 655 (06/12/2026, ordre de Daniel) — JOURNAL DE L'APP. Contrat : ~/hopetsit-social/CONTRAT_JOURNAL_655.md.
 *
 *   publicRouter — POST /api/v1/app-log (avec ou sans compte). Monté AVANT le lecteur JSON global (25 Mo) :
 *                  son propre lecteur s'arrête à 64 ko. Réponse 204 dans TOUS les cas, même en erreur.
 *                  Ordre : jeton lu sans base → interrupteur et limite (sans lire le corps) → corps ≤ 64 ko → tri.
 *   adminRouter  — GET /admin/app-log-655?days=7[&build&platform&screen][&summary=1],
 *                  GET /admin/app-log-655/:fingerprint (50 dernières occurrences),
 *                  POST /admin/app-log-655/:fingerprint/ack { note } (« vu / traité »).
 */
const express = require('express');
const { optionalAuth, requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');
const svc = require('../services/appLog655');

const noContent = (res) => { if (!res.headersSent) res.status(204).end(); };

const publicRouter = express.Router();
publicRouter.post(
  '/',
  optionalAuth, // vérifie la signature du jeton, sans base de données
  (req, res, next) => {
    if (!svc.enabled()) return noContent(res);
    const len = Number(req.headers['content-length']);
    if (Number.isFinite(len) && len > svc.MAX_BODY_BYTES) return noContent(res);
    if (svc.budgetFor({ ip: req.ip, userId: req.user && req.user.id }) <= 0) return noContent(res);
    return next();
  },
  express.raw({ type: () => true, limit: svc.MAX_BODY }),
  async (req, res) => {
    try {
      await svc.ingest({ body: req.body, ip: req.ip, user: req.user });
    } catch (_) { /* jamais d'erreur visible */ }
    return noContent(res);
  },
);
// Corps trop gros, JSON illisible, flux coupé… : 204 quand même, rien d'écrit.
// eslint-disable-next-line no-unused-vars
publicRouter.use((err, req, res, next) => noContent(res));

const adminRouter = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];
const FP = /^[a-f0-9]{16}$/;

adminRouter.get('/', requireAdmin, async (req, res) => {
  try {
    const q = req.query || {};
    return res.json(await svc.adminList({ days: q.days, build: q.build, platform: q.platform, screen: q.screen, summary: q.summary === '1' || q.summary === 'true' }));
  } catch (e) {
    logger.error('[adminAppLog655]', e);
    return res.status(500).json({ error: 'Unable to read the app log.' });
  }
});
adminRouter.get('/:fingerprint', requireAdmin, async (req, res) => {
  try {
    if (!FP.test(String(req.params.fingerprint || ''))) return res.status(400).json({ error: 'Invalid fingerprint.' });
    const out = await svc.adminOccurrences(req.params.fingerprint);
    if (!out) return res.status(404).json({ error: 'Fingerprint not found.' });
    return res.json(out);
  } catch (e) {
    logger.error('[adminAppLog655] occurrences', e);
    return res.status(500).json({ error: 'Unable to read the app log.' });
  }
});
adminRouter.post('/:fingerprint/ack', requireAdmin, async (req, res) => {
  try {
    if (!FP.test(String(req.params.fingerprint || ''))) return res.status(400).json({ error: 'Invalid fingerprint.' });
    const out = await svc.adminAck(req.params.fingerprint, { note: req.body && req.body.note, by: req.user && req.user.id });
    if (!out) return res.status(404).json({ error: 'Fingerprint not found.' });
    return res.json({ ok: true, ...out });
  } catch (e) {
    logger.error('[adminAppLog655] ack', e);
    return res.status(500).json({ error: 'Unable to save.' });
  }
});

module.exports = { publicRouter, adminRouter };
