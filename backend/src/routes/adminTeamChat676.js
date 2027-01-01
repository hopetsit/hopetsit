'use strict';
/**
 * 01/01/2027 (NEO, build 676, point 36) — la conversation « HoPetSit », côté ÉQUIPE. C'est la SEULE porte par laquelle un
 * message peut être écrit au nom de HoPetSit. Compte admin obligatoire, chaque action au journal (sans le texte).
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');
const team = require('../services/teamChat676');

const router = express.Router();
router.use(requireAuth, requireRole('admin'), auditAdmin);
const run = (fn) => async (req, res) => {
  try { res.json(await fn(req)); } catch (e) {
    if (!e.status) logger.error('[admin/team-chat]', e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Action impossible. Réessaie.', ...(e.code ? { code: e.code } : {}) });
  }
};
const body = (req) => { const { text, key, withEmail } = req.body || {}; return { text, key, withEmail, adminId: req.user && req.user.id }; };

router.get('/', run((req) => team.list({ filter: req.query.filtre === 'tous' ? 'tous' : 'a_repondre', limit: req.query.limit })));
router.post('/messages', run((req) => { const { role, userId } = req.body || {}; return team.fromTeam({ role, userId, ...body(req) }); }));
router.get('/:threadId', run((req) => team.one({ threadId: req.params.threadId, before: String(req.query.before || '') })));
router.post('/:threadId/read', run((req) => team.readByTeam({ threadId: req.params.threadId })));
router.post('/:threadId/done', run((req) => team.done({ threadId: req.params.threadId })));
router.post('/:threadId/messages', run((req) => team.fromTeam({ threadId: req.params.threadId, ...body(req) })));

module.exports = router;
