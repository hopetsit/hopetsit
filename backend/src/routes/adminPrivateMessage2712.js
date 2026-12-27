'use strict';
/**
 * 27/12/2026 (BOB, Daniel : « écris à Alex seul… crée-moi un onglet ») — onglet « Message privé » de l'admin.
 *   GET  /admin/private-message-2712          → { items } : les derniers envois
 *   POST /admin/private-message-2712          { role, userId, text, withEmail, key } → { created, push, bell, email }
 * Une seule personne par envoi : services/adminPrivateMessage2712.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')];

router.get('/', requireAdmin, async (req, res) => {
  try { res.json({ items: await require('../services/adminPrivateMessage2712').list() }); } catch (e) {
    logger.error('[admin/private-message-2712]', e); res.status(500).json({ error: 'Lecture impossible.' });
  }
});

router.post('/', requireAdmin, express.json(), async (req, res) => {
  try {
    const { role, userId, text, withEmail, key } = req.body || {};
    res.json(await require('../services/adminPrivateMessage2712').sendPrivate({ role, userId, text, withEmail, key, adminId: req.user && req.user.id }));
  } catch (e) {
    if (!e.status) logger.error('[admin/private-message-2712/post]', e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Envoi échoué.' });
  }
});

module.exports = router;
