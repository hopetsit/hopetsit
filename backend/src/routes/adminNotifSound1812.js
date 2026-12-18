'use strict';

/**
 * 18/12/2026 (BOB, Daniel : « Oui, tous ») — passe les profils restés sur la grenouille (posée d'office à
 * l'inscription) au son HoPetSit. À lancer UNE fois, le jour de la 668.
 *
 *   GET  /api/v1/admin/notif-sound-1812          → { counts } par rôle et par son, lecture seule
 *   POST /api/v1/admin/notif-sound-1812/switch   { confirm: 'grenouille-vers-hopetsit' }
 *        → { changed, ids: { owner: [], sitter: [], walker: [] } } — GARDER ids : c'est la sauvegarde
 *   POST /api/v1/admin/notif-sound-1812/restore  { ids } → remet la grenouille à ces profils, sauf à ceux qui
 *        ont choisi un autre son entre-temps.
 * Seul `notificationPrefs.sound` est écrit. Tous les autres choix restent tels quels. Aucune notification envoyée.
 */

const express = require('express');
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];
const FIELD = 'notificationPrefs.sound';
const CONFIRM = 'grenouille-vers-hopetsit';
const models = () => [
  ['owner', require('../models/Owner')],
  ['sitter', require('../models/Sitter')],
  ['walker', require('../models/Walker')],
];

const wrap = (fn) => async (req, res) => {
  try {
    return await fn(req, res);
  } catch (e) {
    logger.error('[admin/notif-sound-1812]', e);
    return res.status(500).json({ error: e.message });
  }
};

router.get('/', requireAdmin, wrap(async (req, res) => {
  const counts = {};
  for (const [role, M] of models()) {
    // eslint-disable-next-line no-await-in-loop
    const rows = await M.aggregate([{ $group: { _id: '$notificationPrefs.sound', n: { $sum: 1 } } }]);
    counts[role] = Object.fromEntries(rows.map((r) => [r._id || 'aucun', r.n]));
  }
  return res.json({ counts });
}));

router.post('/switch', requireAdmin, wrap(async (req, res) => {
  if (!req.body || req.body.confirm !== CONFIRM) {
    return res.status(400).json({ error: `confirm doit valoir « ${CONFIRM} ».` });
  }
  // Toutes les listes sont lues AVANT la première écriture : la sauvegarde est complète même si une écriture échoue.
  const ids = {};
  for (const [role, M] of models()) {
    // eslint-disable-next-line no-await-in-loop
    ids[role] = (await M.find({ [FIELD]: 'frog' }).select('_id').lean()).map((d) => String(d._id));
  }
  let changed = 0;
  const failed = [];
  for (const [role, M] of models()) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const r = await M.updateMany({ _id: { $in: ids[role] }, [FIELD]: 'frog' }, { $set: { [FIELD]: 'default' } }, { timestamps: false });
      changed += r.modifiedCount;
    } catch (e) {
      logger.error(`[admin/notif-sound-1812] ${role}`, e);
      failed.push(role);
    }
  }
  logger.info(`[admin/notif-sound-1812] ${changed} profil(s) passés au son HoPetSit par ${req.user?.id}`);
  return res.json({ changed, failed, ids });
}));

router.post('/restore', requireAdmin, wrap(async (req, res) => {
  const given = (req.body && req.body.ids) || {};
  let restored = 0;
  for (const [role, M] of models()) {
    const list = (Array.isArray(given[role]) ? given[role] : []).filter((x) => mongoose.Types.ObjectId.isValid(x));
    if (list.length) {
      // eslint-disable-next-line no-await-in-loop
      const r = await M.updateMany({ _id: { $in: list }, [FIELD]: 'default' }, { $set: { [FIELD]: 'frog' } }, { timestamps: false });
      restored += r.modifiedCount;
    }
  }
  return res.json({ restored });
}));

module.exports = router;
