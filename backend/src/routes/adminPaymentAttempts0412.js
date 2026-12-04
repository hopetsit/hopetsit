/**
 * 0412 — journal des refus de paiement : LECTURE SEULE pour l'admin.
 *   GET /admin/payment-attempts-0412?days=30[&limit=100]
 *   → compteurs par étape et par code + dernières lignes (identifiants, code, statut HTTP, devise, montant, canal).
 * Jamais d'adresse e-mail, de téléphone ni de nom. Rien n'est écrit, rien n'est envoyé.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];

router.get('/', requireAdmin, async (req, res) => {
  try {
    return res.json(await require('../services/paymentAttempt0412').adminSummary({ days: req.query.days, limit: req.query.limit }));
  } catch (e) {
    logger.error('[adminPaymentAttempts0412]', e);
    return res.status(500).json({ error: 'Unable to list payment attempts.' });
  }
});

module.exports = router;
