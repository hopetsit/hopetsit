'use strict';
/**
 * 657 (07/12/2026) — deux lectures ADMIN, sans écriture en base :
 *   GET /admin/perf-657?limit=30&minCalls=3      → temps de réponse par route sur 24 h (services/perfStats657)
 *   GET /admin/dead-avatars-657?limit=150&mode=sample|recent[&role=]  → photos de profil qui ne répondent plus
 *       (services/deadAvatars657 ; lecture lente : jusqu'à ~20 s pour 600 profils)
 *   GET /admin/dead-avatars-657/state            → ce que le serveur a en mémoire, sans rien interroger
 *   GET /admin/pet-video-uploads-657             → envois directs de vidéos d'animal : compteurs par état, orphelins
 *       en attente de nettoyage, derniers effacements et dernières erreurs (services/petVideoDirect657)
 * Protégées comme les autres routes admin (jeton + rôle admin), tracées par auditAdmin.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');

const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];

const perfRouter = express.Router();
perfRouter.get('/', requireAdmin, (req, res) => {
  try {
    const q = req.query || {};
    const minCalls = Math.min(1000, Math.max(1, parseInt(q.minCalls, 10) || 1));
    return res.json(require('../services/perfStats657').snapshot({ limit: q.limit, minCalls }));
  } catch (e) {
    logger.error('[admin/perf-657]', e);
    return res.status(500).json({ error: 'Unable to read response times.' });
  }
});

const avatarsRouter = express.Router();
avatarsRouter.get('/state', requireAdmin, (req, res) => res.json(require('../services/deadAvatars657').state()));
avatarsRouter.get('/', requireAdmin, async (req, res) => {
  try {
    const q = req.query || {};
    const out = await require('../services/deadAvatars657').scan({ limit: q.limit, mode: q.mode, role: q.role });
    if (out && out.code === 'SCAN_RUNNING') return res.status(429).json(out);
    return res.json(out);
  } catch (e) {
    logger.error('[admin/dead-avatars-657]', e);
    return res.status(500).json({ error: 'Unable to check profile photos.' });
  }
});

const petVideoRouter = express.Router();
petVideoRouter.get('/', requireAdmin, async (req, res) => {
  try {
    return res.json(await require('../services/petVideoDirect657').adminState657());
  } catch (e) {
    logger.error('[admin/pet-video-uploads-657]', e);
    return res.status(500).json({ error: 'Unable to read pet video uploads.' });
  }
});

module.exports = { perfRouter, avatarsRouter, petVideoRouter };
