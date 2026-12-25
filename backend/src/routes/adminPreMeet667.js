'use strict';
/**
 * 667 (Daniel, 15/12 : « rajouter dans l'admin les rdv ») — GET /admin/pre-meet667 : les RENCONTRES GRATUITES, ce
 * qu'elles deviennent, et la fuite possible (rencontre faite, rien de réservé 7 jours après). Lecture seule.
 * Comptes de test et équipe exclus. Jamais le message joint ni le contenu des conversations.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')];
const DAY = 86400000;
const OPEN = ['PENDING', 'RESCHEDULE_PROPOSED'];
const dayIn = (d, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));

/** Compteurs et étape d'une liste déjà filtrée. Pure. */
function summarize(items, now = new Date()) {
  const today = dayIn(now, 'Europe/Paris');
  const c = { proposedToday: 0, meetToday: 0, waiting: 0, upcoming: 0, past: 0, cancelled: 0, accepted: 0, bookedAfter: 0, leak7: 0 };
  for (const m of items) {
    const end = new Date(m.startAt).getTime() + (m.durationMin || 30) * 60000; const over = end <= now.getTime();
    m.phase = ['DECLINED', 'CANCELLED', 'EXPIRED'].includes(m.status) ? 'cancelled' : (OPEN.includes(m.status) ? (over ? 'cancelled' : 'waiting') : (over ? 'past' : 'upcoming'));
    if (dayIn(m.createdAt, 'Europe/Paris') === today) c.proposedToday += 1;
    if ((m.phase === 'upcoming' || m.phase === 'past') && dayIn(m.startAt, m.tz || 'Europe/Paris') === dayIn(now, m.tz || 'Europe/Paris')) c.meetToday += 1;
    c[m.phase] += 1;
    if (m.phase === 'upcoming' || m.phase === 'past') c.accepted += 1;
    if (m.booking) c.bookedAfter += 1;
    // Fuite possible : on ne dit jamais « payé ailleurs », seulement « rien de réservé ici ».
    m.leak = m.phase === 'past' && !m.booking && !['postponed', 'not_happened', 'stop'].includes(m.outcome) && now.getTime() - end >= 7 * DAY;
    if (m.leak) c.leak7 += 1;
  }
  return c;
}

router.get('/', requireAdmin, async (req, res) => {
  try {
    const { isInternalDoc } = require('../utils/userCounts');
    const list = await require('../models/PreMeet667').find({ createdAt: { $gte: new Date(Date.now() - 120 * DAY) } }).select('-note').sort({ startAt: -1 }).limit(500).lean();
    const by = async (Model, ids) => new Map((await Model.find({ _id: { $in: ids } }).select('name email isStaff city location country').lean()).map((d) => [String(d._id), d]));
    const ids = (role) => list.filter((m) => m.providerRole === role).map((m) => m.providerId);
    const [owners, sitters, walkers, posts, offApp] = await Promise.all([
      by(require('../models/Owner'), list.map((m) => m.ownerId)), by(require('../models/Sitter'), ids('sitter')), by(require('../models/Walker'), ids('walker')),
      require('../models/Post').find({ _id: { $in: list.map((m) => m.postId).filter(Boolean) } }).select('petId petIds city').lean(),
      require('../models/Report').countDocuments({ reason: 'off_platform', status: { $in: ['open', 'reviewing'] } }),
    ]);
    const postOf = new Map(posts.map((p) => [String(p._id), p]));
    const petIds = posts.flatMap((p) => (p.petIds && p.petIds.length ? p.petIds : [p.petId])).filter(Boolean);
    const pets = new Map((await require('../models/Pet').find({ _id: { $in: petIds } }).select('petName').lean()).map((p) => [String(p._id), p.petName]));
    const paid = await require('../models/Booking').find({ ownerId: { $in: list.map((m) => m.ownerId) }, paymentStatus: 'paid' }).select('ownerId sitterId walkerId paidAt createdAt pricing.totalPrice pricing.currency').lean();
    let excluded = 0; const items = [];
    for (const m of list) {
      const o = owners.get(String(m.ownerId)); const p = (m.providerRole === 'walker' ? walkers : sitters).get(String(m.providerId));
      if (!o || !p || isInternalDoc(o) || isInternalDoc(p)) { excluded += 1; continue; }
      const b = paid.find((x) => String(x.ownerId) === String(m.ownerId) && String(x.sitterId || x.walkerId) === String(m.providerId) && new Date(x.paidAt || x.createdAt) >= new Date(m.createdAt));
      const post = m.postId ? postOf.get(String(m.postId)) : null;
      const names = post ? (post.petIds && post.petIds.length ? post.petIds : [post.petId]).filter(Boolean).map((i) => pets.get(String(i))).filter(Boolean) : [];
      items.push({
        id: String(m._id), conversationId: String(m.conversationId), postId: m.postId ? String(m.postId) : null, owner: o.name || '', provider: p.name || '', providerRole: m.providerRole,
        pets: names, city: (post && post.city) || (o.location && o.location.city) || o.city || '', startAt: m.startAt, durationMin: m.durationMin, tz: m.tz, place: m.placeLabel,
        status: m.status, turn: m.turn, proposedBy: m.proposedBy, outcome: m.outcome || '', createdAt: m.createdAt,
        booking: b ? { id: String(b._id), total: b.pricing && b.pricing.totalPrice, currency: b.pricing && b.pricing.currency } : null,
      });
    }
    const counters = summarize(items);
    res.json({ enabled: require('../services/preMeet667').enabled(), generatedAt: new Date().toISOString(), counters: { ...counters, offAppReports: offApp }, excludedTest: excluded, items });
  } catch (e) {
    logger.error('[admin/pre-meet667]', e);
    res.status(500).json({ error: 'Unable to load the meetings.' });
  }
});

// 25/12 (BOB, Daniel « Oui, corrige-les ») — POST /admin/pre-meet667/text-2512 { ids, apply } : texte des cartes en attente. À blanc par défaut.
router.post('/text-2512', requireAdmin, express.json(), async (req, res) => {
  const { ids, apply } = req.body || {};
  if (!Array.isArray(ids) || !ids.length || ids.length > 5 || !ids.every((i) => typeof i === 'string' && /^[a-f0-9]{24}$/i.test(i))) return res.status(400).json({ error: '1 à 5 identifiants de rencontre.' });
  try {
    return res.json({ applied: apply === true, items: await require('../services/preMeet667').refreshText2512(ids, { apply: apply === true }) });
  } catch (e) {
    logger.error('[admin/pre-meet667/text-2512]', e);
    return res.status(500).json({ error: 'Unable to update the text.' });
  }
});

module.exports = router;
module.exports.summarize = summarize;
