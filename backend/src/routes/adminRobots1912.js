'use strict';

/**
 * 19/12/2026 (BOB) — les téléphones de test de Google reconnus (utils/robot1912.js). LECTURE SEULE.
 *   GET /admin/robots-1912 → { on, profiles, emails } ; l'admin s'en sert pour les ranger dans « comptes de test ».
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const robot = require('../utils/robot1912');

const router = express.Router();
router.get('/', [requireAuth, requireRole('admin'), auditAdmin], (req, res) => {
  const emails = robot.robotEmails();
  res.json({ on: robot.on(), profiles: robot.robotIds().length, emails });
});
module.exports = router;
