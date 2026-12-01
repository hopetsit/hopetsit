/**
 * 0112 (BOB, Daniel : « rajoute-moi un bouton relance des propriétaires pour qu'ils reviennent répondre »)
 *   GET  /admin/owner-remind-0112           → simulation « Relancer tous » (rien d'écrit ni d'envoyé)
 *   GET  /admin/owner-remind-0112/status?ids=a,b → relances faites par demande (pour les cartes)
 *   POST /admin/owner-remind-0112/all       → relance toutes les demandes qui peuvent l'être
 *   POST /admin/owner-remind-0112/:postId   → relance UNE demande (body { dryRun:true } = simulation)
 * Garde-fous dans services/ownerManualRemind0112.js (3 max par demande, 48 h d'écart, jamais la nuit…).
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];
const svc = () => require('../services/ownerManualRemind0112');

router.get('/', requireAdmin, async (req, res) => {
  try {
    return res.json(await svc().remindAll({ dryRun: true }));
  } catch (e) {
    logger.error('[adminOwnerRemind0112] simulation', e);
    return res.status(500).json({ error: 'Unable to simulate.' });
  }
});

router.get('/status', requireAdmin, async (req, res) => {
  try {
    const ids = String(req.query.ids || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 300);
    return res.json({ enabled: svc().enabled(), status: await svc().statusFor(ids) });
  } catch (e) {
    logger.error('[adminOwnerRemind0112] status', e);
    return res.status(500).json({ error: 'Unable to read.' });
  }
});

router.post('/all', requireAdmin, async (req, res) => {
  try {
    const dryRun = !!(req.body && req.body.dryRun === true);
    return res.json(await svc().remindAll({ dryRun }));
  } catch (e) {
    logger.error('[adminOwnerRemind0112] all', e);
    return res.status(500).json({ error: 'Unable to remind.' });
  }
});

router.post('/:postId', requireAdmin, async (req, res) => {
  try {
    const dryRun = !!(req.body && req.body.dryRun === true);
    return res.json(await svc().remindOne(req.params.postId, { dryRun }));
  } catch (e) {
    logger.error('[adminOwnerRemind0112] one', e);
    return res.status(500).json({ error: 'Unable to remind.' });
  }
});

module.exports = router;
