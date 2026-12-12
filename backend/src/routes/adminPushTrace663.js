/**
 * 663 (lot PUSH, 12/12/2026) — LECTURE de la trace des push (models/PushTrace663). Admin seulement, lecture seule.
 *   GET /api/v1/admin/push-trace-663?recipientId=&type=&role=&outcome=&since=&until=&limit=
 *     → { count, summary: { sent, failed, skipped, byType, errors }, rows: [...] } (plus récents d'abord, 500 max).
 *   `since` / `until` : date ISO ; par défaut les 7 derniers jours. Jamais de jeton dans la réponse (il n'est pas stocké).
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];

const dateOr = (v, d) => {
  if (!v) return d;
  const x = new Date(String(v));
  return Number.isNaN(x.getTime()) ? d : x;
};
const clean = (v, max = 80) => String(v || '').trim().slice(0, max);

/** Filtre Mongo depuis la requête (pur, testé). */
const buildQuery = (q = {}, now = new Date()) => {
  const since = dateOr(q.since, new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000));
  const until = dateOr(q.until, now);
  const filter = { createdAt: { $gte: since, $lte: until } };
  const rid = clean(q.recipientId, 40);
  if (/^[a-f0-9]{24}$/i.test(rid)) filter.recipientId = rid;
  const type = clean(q.type);
  if (type) filter.type = type;
  const role = clean(q.role, 10);
  if (['owner', 'sitter', 'walker'].includes(role)) filter.recipientRole = role;
  const outcome = clean(q.outcome, 10);
  if (['sent', 'failed', 'skipped'].includes(outcome)) filter.outcome = outcome;
  const limit = Math.max(1, Math.min(500, Number.parseInt(q.limit, 10) || 200));
  return { filter, limit, since, until };
};

router.get('/', requireAdmin, async (req, res) => {
  try {
    const PushTrace = require('../models/PushTrace663');
    const { filter, limit, since, until } = buildQuery(req.query || {});
    const rows = await PushTrace.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    const summary = { sent: 0, failed: 0, skipped: 0, byType: {}, skipReasons: {}, errors: {} };
    for (const r of rows) {
      if (summary[r.outcome] != null) summary[r.outcome] += 1;
      summary.byType[r.type] = (summary.byType[r.type] || 0) + 1;
      if (r.skipReason) summary.skipReasons[r.skipReason] = (summary.skipReasons[r.skipReason] || 0) + 1;
      for (const e of r.fcmErrors || []) {
        const k = `${e.code} · ${e.platform} ${e.build || '?'}`;
        summary.errors[k] = (summary.errors[k] || 0) + (e.count || 1);
      }
    }
    return res.json({ since, until, count: rows.length, summary, rows });
  } catch (e) {
    logger.error('[admin/push-trace-663]', e);
    return res.status(500).json({ error: 'Unable to read push trace.' });
  }
});

module.exports = router;
module.exports.buildQuery = buildQuery;
