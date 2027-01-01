'use strict';

/**
 * 01/01/2027 (ADA, décision de BOB ; demande écrite d'une gardienne le 20/12 : « 20 km maximum ») — poser le rayon des
 * alertes d'un gardien ou d'un promeneur depuis l'admin.
 *
 *   POST /admin/alert-radius-0101/:role/:id { km }   (role = sitter | walker, km entier de 1 à 100)
 *     → { ok, changed, before, coverageRadiusKm, coverageRadiusSetAt }
 *
 * Écrit exactement ce que la personne écrit elle-même dans « Modifier le profil » (sitterController.updateSitterProfile,
 * walkerController.updateMyWalkerProfile) : `coverageRadiusKm` et `coverageRadiusSetAt`. Une seule différence, voulue :
 * la MÊME valeur sur un rayon jamais réglé pose quand même la date, sinon ce rayon ne limiterait rien (alertes à 100 km).
 * La même valeur sur un rayon déjà réglé ne change rien. Rien d'autre : ni e-mail, ni message, ni les autres champs du profil.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { radiusChanged } = require('../utils/ownAlertRadius2012');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')]; // le journal d'audit est déjà posé sur tout /admin (app.js) : une seule ligne
const MODELS = { sitter: 'Sitter', walker: 'Walker' };
const MIN = 1;
const MAX = 100; // le maximum du modèle Walker, et la portée des alertes (services/requestAlert612)

router.post('/:role/:id', requireAdmin, async (req, res) => {
  const { role, id } = req.params;
  const km = (req.body || {}).km;
  if (!Object.hasOwn(MODELS, role)) return res.status(400).json({ error: 'Seuls un gardien ou un promeneur ont un rayon d\'alertes.', code: 'BAD_ROLE' });
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(404).json({ error: 'Profil introuvable.' });
  if (!Number.isInteger(km) || km < MIN || km > MAX) return res.status(400).json({ error: `Le rayon doit être un nombre entier de ${MIN} à ${MAX} km.`, code: 'BAD_RADIUS' });
  try {
    const Model = require(`../models/${MODELS[role]}`);
    const doc = await Model.findById(id).select('coverageRadiusKm coverageRadiusSetAt').lean();
    if (!doc) return res.status(404).json({ error: 'Profil introuvable.' });
    const before = doc.coverageRadiusKm ?? null;
    const changed = radiusChanged(before, km) || !doc.coverageRadiusSetAt;
    if (changed) {
      await Model.updateOne({ _id: id }, { $set: { coverageRadiusKm: km, coverageRadiusSetAt: new Date() } }, { runValidators: true });
      logger.info(`[admin] rayon des alertes ${role} ${id} : ${before} → ${km} km, par ${req.user.id}, le ${new Date().toISOString()}`);
    }
    const now = await Model.findById(id).select('coverageRadiusKm coverageRadiusSetAt').lean(); // relu en base
    return res.json({ ok: true, changed, before, coverageRadiusKm: now.coverageRadiusKm, coverageRadiusSetAt: now.coverageRadiusSetAt || null });
  } catch (e) {
    logger.error('[admin/alert-radius-0101]', e);
    return res.status(500).json({ error: 'Rayon non enregistré.' });
  }
});

module.exports = router;
