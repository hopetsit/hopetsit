'use strict';
/**
 * 23/12/2026 (BOB, accord de Daniel) — GET /admin/invoices-2312 : les factures tiennent-elles la règle « une seule par
 * réservation » ? Lecture seule : le nombre de factures, la présence de l'index unique, et les réservations qui en ont
 * plusieurs (numéros et dates seulement, aucun nom, aucun montant).
 */
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')];

router.get('/', requireAdmin, async (req, res) => {
  try {
    res.json(await require('../utils/invoiceUnique2312').etat(mongoose.connection.db));
  } catch (e) {
    logger.error('[admin/invoices-2312]', e);
    res.status(500).json({ error: 'Lecture impossible.' });
  }
});

module.exports = router;
