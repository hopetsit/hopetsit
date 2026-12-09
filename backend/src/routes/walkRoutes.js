const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  startWalk,
  pushPosition,
  endWalk,
  getActiveWalk,
  resumeWalk,
  pawmapWalks,
} = require('../controllers/walkController');

const router = express.Router();

// 0412 (B4) — un vrai PROMENEUR (rôle `walker`) était refusé (403) : ces routes n'acceptaient que `sitter`, donc le
// propriétaire d'une promenade ne recevait ni « balade commencée » ni « balade terminée ». Les deux rôles sont
// admis ; le contrôleur vérifie que l'appelant est bien le prestataire de LA réservation.
// Coupe-circuit : WALK_WALKER_ROLE_0412=off (retour au rôle `sitter` seul).
const walkProviderRole = (req, res, next) => {
  const roles = String(process.env.WALK_WALKER_ROLE_0412 || '').trim().toLowerCase() === 'off' ? ['sitter'] : ['sitter', 'walker'];
  return requireRole(...roles)(req, res, next);
};
router.post('/start', requireAuth, walkProviderRole, startWalk);
router.post('/:id/position', requireAuth, walkProviderRole, pushPosition);
router.post('/:id/end', requireAuth, walkProviderRole, endWalk);
router.get('/active', requireAuth, getActiveWalk);
// 0912 (lot H) — reprise explicite + état du direct pour la PawMap (3 profils).
router.post('/:id/resume', requireAuth, walkProviderRole, resumeWalk);
router.get('/pawmap', requireAuth, pawmapWalks);

module.exports = router;
