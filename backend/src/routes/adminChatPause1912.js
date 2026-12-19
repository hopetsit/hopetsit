'use strict';

/**
 * 19/12/2026 (BOB, Daniel) — pause automatique des comptes suspects (services/chatPause1912.js).
 *   GET  /admin/chat-pause-1912/replay?days=60 → qui aurait été mis en pause (lecture seule)
 *   POST /admin/chat-pause-1912/:senderId/release → rend la parole
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const svc = require('../services/chatPause1912');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];

router.get('/replay', requireAdmin, async (req, res) => {
  try {
    res.json(await svc.replay(Math.min(Math.max(parseInt(req.query.days, 10) || 60, 1), 365)));
  } catch (e) { logger.error('[admin/chat-pause-1912]', e); res.status(500).json({ error: e.message }); }
});
router.post('/:senderId/release', requireAdmin, async (req, res) => {
  try {
    if (!/^[a-f0-9]{24}$/i.test(req.params.senderId)) return res.status(400).json({ error: 'senderId invalide.' });
    const row = await svc.release(req.params.senderId);
    if (!row) return res.status(404).json({ error: 'Aucune pause pour ce compte.' });
    logger.info(`[chatPause1912] débloqué ${req.params.senderId} par ${req.user?.id}`);
    return res.json({ ok: true });
  } catch (e) { logger.error('[admin/chat-pause-1912/release]', e); return res.status(500).json({ error: e.message }); }
});
module.exports = router;
