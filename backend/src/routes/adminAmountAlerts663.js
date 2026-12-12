/**
 * 663 (consolidation) — LECTURE des écarts de montant à l'encaissement (models/PaymentAmountAlert663). Admin seul.
 *   GET /api/v1/admin/amount-alerts-663?days=30 → { count, rows } (plus récents d'abord, 200 max).
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');

const router = express.Router();
router.get('/', requireAuth, requireRole('admin'), auditAdmin, async (req, res) => {
  try {
    const days = Math.max(1, Math.min(365, Number.parseInt(req.query && req.query.days, 10) || 30));
    const rows = await require('../models/PaymentAmountAlert663')
      .find({ createdAt: { $gte: new Date(Date.now() - days * 86400000) } }).sort({ createdAt: -1 }).limit(200).lean();
    return res.json({ days, count: rows.length, rows });
  } catch (e) {
    logger.error('[admin/amount-alerts-663]', e);
    return res.status(500).json({ error: 'Unable to read amount alerts.' });
  }
});
module.exports = router;
