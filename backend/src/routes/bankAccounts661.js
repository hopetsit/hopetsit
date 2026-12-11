/**
 * 10/12/2026 (build 661) — routes « plusieurs comptes bancaires ».
 * Monté sur /api/v1/bank-accounts (une ligne dans app.js). Logique :
 * utils/bankAccounts661.js. Aucun appel Airwallex, aucun mouvement d'argent.
 *
 * Prestataire (sitter / walker, le rôle vient du jeton) — interrupteur
 * MULTI_IBAN_661=on, sinon 404 { code: 'MULTI_IBAN_OFF' } :
 *   GET    /bank-accounts                 liste (+ ?includeDeleted=1)
 *   POST   /bank-accounts                 ajouter (corps = celui de PUT /iban, + makeDefault)
 *   PATCH  /bank-accounts/:id/default     choisir le compte par défaut
 *   DELETE /bank-accounts/:id             supprimer (+ replacementId si c'est le défaut)
 * Admin (lecture seule, toujours disponible) :
 *   GET    /bank-accounts/admin/all       tous les comptes, compte par compte
 *
 * Les anciennes routes /sitter/iban et /walker/iban (app 660) ne changent pas.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const logger = require('../utils/logger');
const svc = require('../utils/bankAccounts661');

const router = express.Router();
const requireProvider = requireRole('sitter', 'walker');
const requireAdmin = [requireAuth, requireRole('admin')];

const gate = (req, res, next) => (svc.isEnabled()
  ? next()
  : res.status(404).json({ error: 'Multiple bank accounts are not enabled yet.', code: 'MULTI_IBAN_OFF' }));

function sendError(res, e, tag) {
  if (e instanceof svc.BankAccountsError) {
    return res.status(e.status).json({ error: e.code, code: e.code, ...e.extra });
  }
  logger.error(`[bankAccounts661.${tag}] ${e && e.message}`);
  return res.status(500).json({ error: 'Server error.' });
}

// Admin d'abord (sinon « admin » serait pris pour un :id).
router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    res.json(await svc.adminOverview());
  } catch (e) { sendError(res, e, 'admin'); }
});

router.get('/', requireAuth, requireProvider, gate, async (req, res) => {
  try {
    const includeDeleted = ['1', 'true'].includes(String(req.query.includeDeleted || ''));
    res.json(await svc.listAccounts(req.user.role, req.user.id, { includeDeleted }));
  } catch (e) { sendError(res, e, 'list'); }
});

router.post('/', requireAuth, requireProvider, gate, async (req, res) => {
  try {
    const out = await svc.addAccount(req.user.role, req.user.id, req.body || {});
    logger.info(`[bankAccounts661] ${req.user.role} ${req.user.id} added ${out.account.country} ${out.account.type}`
      + `${out.account.isDefault ? ' (default)' : ''}`);
    res.status(201).json(out);
  } catch (e) { sendError(res, e, 'add'); }
});

router.patch('/:id/default', requireAuth, requireProvider, gate, async (req, res) => {
  try {
    const out = await svc.setDefault(req.user.role, req.user.id, req.params.id);
    logger.info(`[bankAccounts661] ${req.user.role} ${req.user.id} default → ${req.params.id}`);
    res.json(out);
  } catch (e) { sendError(res, e, 'default'); }
});

router.delete('/:id', requireAuth, requireProvider, gate, async (req, res) => {
  try {
    const replacementId = (req.body && req.body.replacementId) || req.query.replacementId || '';
    const out = await svc.deleteAccount(req.user.role, req.user.id, req.params.id, { replacementId });
    logger.info(`[bankAccounts661] ${req.user.role} ${req.user.id} deleted ${req.params.id}`
      + `${replacementId ? ` (new default ${replacementId})` : ''}`);
    res.json(out);
  } catch (e) { sendError(res, e, 'delete'); }
});

module.exports = router;
