/**
 * 21/12/2026 (LEO, contrat de BOB `CONTRAT_HESITATION_2112.md`, ordre de Daniel « site et app de suite ») —
 * « Qu'est-ce qui vous retient ? » : UNE question, un appui, pour savoir POURQUOI un propriétaire qui regarde
 * ses candidats ne choisit pas.
 *
 *   GET  /api/v1/owner-signals/hesitation?postId=<id>   → 200 { ask: true|false }
 *        ask vrai SEULEMENT si : interrupteur HESITATION_2112 ≠ off ; la personne est le propriétaire (ou un de
 *        ses profils, même e-mail) ; la demande n'est pas passée (ni fermée, ni masquée, ni réservée, dates encore
 *        ouvertes : utils/openRequest1111) ; ≥ 1 candidature en attente ; aucune candidature acceptée ni
 *        réservation payée ; ≥ 3 ouvertures réelles (CandidatesView2610, origine web ou app, jamais script) ;
 *        aucune réponse déjà enregistrée pour (demande, propriétaire). Toute erreur → { ask: false }.
 *   POST /api/v1/owner-signals/hesitation  { postId, reason }  → toujours 204.
 *        reason ∈ price | trust | dates | searching | dismissed (la croix). Une seule réponse par
 *        (demande, propriétaire) : la première compte. Appels « script » ignorés. Aucun envoi, aucun cookie,
 *        aucune IP.
 *   GET  /api/v1/admin/hesitation2112?days=30  (adminRouter)
 *        → { counts: { price, trust, dates, searching, dismissed }, items: [{ postId, ownerName, city, reason,
 *          channel, at }] } — comptes de test et de l'équipe exclus ; prénom seulement, jamais d'e-mail.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');
const { classifyOrigin } = require('../utils/ownerReturn2610');

const router = express.Router();
const isId = (s) => /^[a-f0-9]{24}$/i.test(String(s || ''));
const MIN_VIEWS = 3;
const REASONS = ['price', 'trust', 'dates', 'searching', 'dismissed'];
const enabled = () => String(process.env.HESITATION_2112 || '').trim().toLowerCase() !== 'off';
const ownerIdOf = (post) => String(post.ownerId && (post.ownerId._id || post.ownerId));

/** Raison « pas de question » ou null si la carte peut s'afficher. Pur sur les données déjà chargées. */
async function shouldAsk(user, postId, req) {
  if (!enabled()) return 'off';
  if (!isId(postId)) return 'bad_id';
  if (req && classifyOrigin(req) === 'script') return 'script';
  const Post = require('../models/Post');
  const post = await Post.findById(postId).select('ownerId postType status hidden startDate endDate reservedBy').lean();
  if (!post) return 'no_post';
  const { isOwnerOf } = require('./candidatesView2610');
  if (!(await isOwnerOf(user, post))) return 'not_owner';
  if (post.status === 'closed' || post.hidden === true) return 'closed';
  if (post.reservedBy && post.reservedBy.bookingId) return 'reserved';
  if (!require('../utils/openRequest1111').isDateOpen(post)) return 'past';
  const ownerId = ownerIdOf(post);
  const Application = require('../models/Application');
  const apps = await Application.find({ postId, archivedAt: null }).select('status bookingId').lean();
  if (apps.some((a) => a.status === 'accepted')) return 'accepted';
  if (!apps.some((a) => a.status === 'pending')) return 'no_pending';
  const bookingIds = apps.map((a) => a.bookingId).filter(Boolean);
  if (bookingIds.length) {
    const Booking = require('../models/Booking');
    const paid = await Booking.countDocuments({ _id: { $in: bookingIds }, $or: [{ paymentStatus: 'paid' }, { paidAt: { $ne: null } }] });
    if (paid > 0) return 'paid';
  }
  const CandidatesView = require('../models/CandidatesView2610');
  const views = await CandidatesView.countDocuments({ postId: String(postId), ownerId, origin: { $in: ['web', 'app'] } });
  if (views < MIN_VIEWS) return 'few_views';
  const Hesitation = require('../models/Hesitation2112');
  if (await Hesitation.exists({ postId: String(postId), ownerId })) return 'answered';
  return null;
}

router.get('/hesitation', requireAuth, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const why = await shouldAsk(req.user, String(req.query.postId || ''), req);
    return res.json({ ask: why === null });
  } catch (e) {
    logger.warn(`[owner-signals/hesitation GET] ${e?.message || e}`);
    return res.json({ ask: false });
  }
});

router.post('/hesitation', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const postId = String(body.postId || '');
    const reason = String(body.reason || '');
    if (!isId(postId) || !REASONS.includes(reason)) return res.status(204).end();
    const origin = classifyOrigin(req);
    if (origin !== 'web' && origin !== 'app') return res.status(204).end();
    const Post = require('../models/Post');
    const post = await Post.findById(postId).select('ownerId').lean();
    if (!post) return res.status(204).end();
    const { isOwnerOf } = require('./candidatesView2610');
    if (!(await isOwnerOf(req.user, post))) return res.status(204).end();
    const Hesitation = require('../models/Hesitation2112');
    const ownerId = ownerIdOf(post);
    // La première réponse compte : $setOnInsert ne touche jamais une réponse déjà là.
    await Hesitation.updateOne(
      { postId, ownerId },
      { $setOnInsert: { postId, ownerId, reason, channel: origin, origin, appVersion: String(req.headers['x-app-version'] || '').slice(0, 40), at: new Date() } },
      { upsert: true },
    ).catch((e) => { if (e && e.code !== 11000) throw e; });
    return res.status(204).end();
  } catch (e) {
    logger.warn(`[owner-signals/hesitation POST] ${e?.message || e}`);
    return res.status(204).end();
  }
});

/** Map postId → { reason, at } pour le tableau /admin/requests613/board. */
async function hesitationByPost(postIds) {
  const out = new Map();
  const ids = [...new Set((postIds || []).map(String).filter(isId))];
  if (!ids.length) return out;
  const Hesitation = require('../models/Hesitation2112');
  const rows = await Hesitation.find({ postId: { $in: ids } }).select('postId reason at').sort({ at: 1 }).lean();
  for (const r of rows) if (!out.has(r.postId)) out.set(r.postId, { reason: r.reason, at: r.at });
  return out;
}

const adminRouter = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];
adminRouter.get('/', requireAdmin, async (req, res) => {
  try {
    const days = Math.min(365, Math.max(1, parseInt(req.query.days, 10) || 30));
    const since = new Date(Date.now() - days * 86400000);
    const Hesitation = require('../models/Hesitation2112');
    const Owner = require('../models/Owner');
    const Post = require('../models/Post');
    const rows = await Hesitation.find({ at: { $gte: since } }).sort({ at: -1 }).limit(2000).lean();
    const owners = await Owner.find({ _id: { $in: [...new Set(rows.map((r) => r.ownerId).filter(isId))] } }).select('name email isStaff city location').lean();
    const posts = await Post.find({ _id: { $in: [...new Set(rows.map((r) => r.postId).filter(isId))] } }).select('location').lean();
    const kindOf = require('./adminRequestJourney613')._kindOf;
    const ownerById = new Map(owners.map((o) => [String(o._id), o]));
    const postById = new Map(posts.map((p) => [String(p._id), p]));
    const counts = Object.fromEntries(REASONS.map((r) => [r, 0]));
    const items = [];
    for (const r of rows) {
      const o = ownerById.get(String(r.ownerId)) || null;
      if (o && kindOf(o) !== 'real') continue;
      counts[r.reason] = (counts[r.reason] || 0) + 1;
      const p = postById.get(String(r.postId));
      items.push({
        postId: r.postId,
        ownerName: String((o && o.name) || '').trim().split(/\s+/)[0] || '',
        city: (p && p.location && p.location.city) || (o && ((o.location && o.location.city) || o.city)) || '',
        reason: r.reason,
        channel: r.channel || '',
        at: r.at,
      });
    }
    res.json({ days, counts, items });
  } catch (e) {
    logger.error('[admin/hesitation2112]', e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
module.exports.adminRouter = adminRouter;
module.exports.hesitationByPost = hesitationByPost;
module.exports._shouldAsk = shouldAsk;
module.exports.MIN_VIEWS = MIN_VIEWS;
