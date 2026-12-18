/** 667 — rencontre gratuite avant de réserver (services/preMeet667). Interrupteur PRE_MEET_667=on. */
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const svc = require('../services/preMeet667');
const logger = require('../utils/logger');

const router = express.Router();
// Éteint : la route répond proprement, les apps et le site ne montrent rien.
router.get('/status', (req, res) => res.json({ enabled: svc.enabled() }));
router.use(requireAuth, (req, res, next) => (svc.enabled() ? next() : res.status(404).json({ error: 'Not available.', code: 'PRE_MEET_OFF', enabled: false })));
const run = (fn) => async (req, res) => {
  try { res.json(await fn(req)); } catch (e) {
    if (e instanceof svc.MeetError) return res.status(e.status).json({ error: e.message, code: e.code });
    logger.error('[rencontre667]', e);
    return res.status(500).json({ error: 'Something went wrong. Please try again.', code: 'MEET_ERROR' });
  }
  return undefined;
};
router.get('/mine', run(async (req) => ({ enabled: true, items: await svc.mine(req.user) })));
router.get('/conversation/:id', run((req) => svc.forConversation(req.params.id, req.user)));
router.post('/conversation/:id', run((req) => svc.propose(req.params.id, req.user, req.body || {})));
for (const a of ['accept', 'decline', 'cancel', 'reschedule', 'outcome']) router.post(`/:id/${a}`, run((req) => svc.act(req.params.id, req.user, a, req.body || {})));

module.exports = router;
