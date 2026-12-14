'use strict';
/**
 * 09/12/2026 — comptes bancaires internationaux — LECTURE SEULE.
 *
 *   GET /api/v1/admin/bank-schema-0912?country=US&currency=USD[&clearing=ACH]
 *   → { country, currency, local: <champs demandés par l'app>, airwallex: <schéma officiel> | null, error? }
 *
 * Sert à CONFIRMER en production, pays par pays, que les champs demandés dans
 * l'écran « Mon compte bancaire » (utils/bankAccount0912.js) sont bien ceux
 * qu'Airwallex exige (POST /api/v1/beneficiary_api_schemas/generate).
 * Ne crée JAMAIS de bénéficiaire ni de virement.
 *
 *   GET /api/v1/admin/bank-schema-0912/table → la table fixe (sans appel réseau).
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const logger = require('../utils/logger');
const bank = require('../utils/bankAccount0912');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')];

router.get('/table', requireAdmin, (req, res) => {
  res.json({
    countries: bank.SUPPORTED_COUNTRIES.map((c) => bank.bankFieldsFor(c)),
  });
});

router.get('/', requireAdmin, async (req, res) => {
  const country = String(req.query.country || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) {
    return res.status(400).json({ error: 'country (ISO-2) is required.' });
  }
  const currency = String(req.query.currency || '').trim().toUpperCase()
    || bank.defaultAccountCurrency(country);
  if (!/^[A-Z]{3}$/.test(currency)) {
    return res.status(400).json({ error: 'currency (ISO-3) is invalid.' });
  }
  const clearing = String(req.query.clearing || '').trim().toUpperCase();
  const local = bank.bankFieldsFor(country, { walletCurrency: currency });
  try {
    const airwallex = require('../services/airwallexService');
    const schema = await airwallex.getBeneficiaryApiSchema({
      bankCountryCode: country,
      accountCurrency: currency,
      localClearingSystem: clearing || undefined,
      // 14/12 — ?address=FR : banque et domicile dans deux pays différents.
      addressCountryCode: /^[A-Za-z]{2}$/.test(String(req.query.address || '')) ? String(req.query.address) : country,
    });
    return res.json({ country, currency, local, airwallex: schema || null });
  } catch (e) {
    // 400 SCHEMA_DEFINITION_NOT_FOUND = combinaison non prise en charge par Airwallex.
    logger.warn(`[admin.bank-schema-0912] ${country}/${currency}: ${e && e.message}`);
    return res.json({
      country,
      currency,
      local,
      airwallex: null,
      error: (e && e.message) || String(e),
      code: (e && e.code) || '',
    });
  }
});

module.exports = router;
