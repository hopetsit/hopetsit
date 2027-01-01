'use strict';
/**
 * 01/01/2027 (NEO, build 676, point 36) — la conversation « HoPetSit », côté PERSONNE (services/teamChat676).
 *   GET  /team-chat?resume=1&before=<id>   · POST /team-chat { text, key }   · POST /team-chat/read
 * Aucun identifiant de fil ni de personne n'est accepté : chacun ne peut demander que le sien (jeton).
 */
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const logger = require('../utils/logger');
const team = require('../services/teamChat676');

const router = express.Router();
const run = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (!e.status) logger.error('[team-chat]', e);
    res.status(e.status || 500).json(e.status ? { error: e.message, code: e.code, ...e.extra } : { error: 'Unable to process your request.' });
  }
};
const me = (req) => ({ userId: String(req.user.id), role: String(req.user.role || '').toLowerCase() });

router.get('/', requireAuth, run(async (req, res) => {
  res.json(await team.mine({ ...me(req), before: String(req.query.before || ''), summary: req.query.resume === '1' }));
}));
router.post('/', requireAuth, run(async (req, res) => {
  const { text, key } = req.body || {};
  const r = await team.fromUser({ ...me(req), text, key });
  res.status(r.duplicate ? 200 : 201).json(r);
}));
router.post('/read', requireAuth, run(async (req, res) => { res.json(await team.readByUser(me(req))); }));

module.exports = router;
