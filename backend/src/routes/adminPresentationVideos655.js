/**
 * 655 (05/12/2026) — PRÉSENTATION VIDÉO, routes ADMIN (monté sous /admin/presentation-videos-655).
 *   GET    /                         → { summary, items } : prestataire (rôle, id, nom), url, miniature,
 *                                      durée, date, état, motif, signalements (total, à traiter, derniers motifs)
 *   POST   /:role/:userId/hide { reason }  → masquée (le champ disparaît pour les propriétaires et le public)
 *   POST   /:role/:userId/show            → visible ; les signalements reçus jusqu'ici sont « traités »
 *   DELETE /:role/:userId                 → effacée du stockage et du profil, signalements retirés
 * Jamais d'e-mail, de téléphone ni de chemin de stockage dans les réponses. Marche aussi interrupteur coupé.
 */
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');
const video = require('../services/presentationVideo655');
const { PresentationVideoReport655 } = require('../models/PresentationVideo655');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];

const target = (req, res) => {
  const role = String(req.params.role || '').toLowerCase();
  const userId = String(req.params.userId || '');
  if (!['sitter', 'walker'].includes(role) || !mongoose.Types.ObjectId.isValid(userId)) {
    res.status(400).json({ error: 'Invalid role or id.', code: 'INVALID_TARGET' });
    return null;
  }
  return { role, userId, Model: video.modelFor(role) };
};

const nameOf = (d) => String(d.name || [d.firstName, d.lastName].filter(Boolean).join(' ') || '').trim();

router.get('/', requireAdmin, async (req, res) => {
  try {
    const filter = { 'presentationVideo655.url': { $nin: ['', null] } };
    const fields = 'name firstName lastName presentationVideo655 location.city';
    const [sitters, walkers] = await Promise.all([
      video.modelFor('sitter').find(filter).select(fields).lean(),
      video.modelFor('walker').find(filter).select(fields).lean(),
    ]);
    const rows = [...sitters.map((d) => ['sitter', d]), ...walkers.map((d) => ['walker', d])];
    const keys = rows.map(([, d]) => d.presentationVideo655.publicId).filter(Boolean);
    const reports = keys.length
      ? await PresentationVideoReport655.find({ videoKey: { $in: keys } }).sort({ createdAt: -1 }).lean()
      : [];
    const byKey = new Map();
    for (const r of reports) {
      if (!byKey.has(r.videoKey)) byKey.set(r.videoKey, []);
      byKey.get(r.videoKey).push(r);
    }
    const items = rows.map(([role, d]) => {
      const v = d.presentationVideo655;
      const list = byKey.get(v.publicId) || [];
      const reviewedAt = v.reviewedAt ? new Date(v.reviewedAt).getTime() : 0;
      const pending = list.filter((r) => new Date(r.createdAt).getTime() > reviewedAt);
      return {
        role,
        userId: String(d._id),
        name: nameOf(d),
        city: (d.location && d.location.city) || '',
        url: v.url,
        thumbUrl: v.thumbUrl || '',
        durationSec: Math.round(Number(v.durationSec) || 0),
        uploadedAt: v.uploadedAt || null,
        status: v.status === 'hidden' ? 'hidden' : 'visible',
        hiddenReason: v.hiddenReason || '',
        hiddenAt: v.hiddenAt || null,
        reports: list.length,
        pendingReports: pending.length,
        lastReportAt: list[0] ? list[0].createdAt : null,
        firstPendingAt: pending.length ? pending[pending.length - 1].createdAt : null,
        reasons: list.slice(0, 5).map((r) => ({ reason: r.reason || '', at: r.createdAt })),
      };
    });
    // signalées à traiter d'abord, puis les plus récentes
    items.sort((a, b) => (b.pendingReports > 0) - (a.pendingReports > 0)
      || new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
    const summary = {
      enabled: video.enabled(),
      total: items.length,
      visible: items.filter((i) => i.status === 'visible').length,
      hidden: items.filter((i) => i.status === 'hidden').length,
      // compteur de « À traiter » : vidéos encore visibles avec un signalement non traité
      flagged: items.filter((i) => i.status === 'visible' && i.pendingReports > 0).length,
    };
    return res.json({ summary, items });
  } catch (e) {
    logger.error('[adminPresentationVideos655] liste', e);
    return res.status(500).json({ error: 'Unable to list presentation videos.' });
  }
});

const setStatus = (status) => async (req, res) => {
  const t = target(req, res);
  if (!t) return undefined;
  try {
    const now = new Date();
    const set = status === 'hidden'
      ? {
        'presentationVideo655.status': 'hidden',
        'presentationVideo655.hiddenReason': video.cleanText((req.body || {}).reason),
        'presentationVideo655.hiddenAt': now,
        'presentationVideo655.reviewedAt': now,
      }
      : {
        'presentationVideo655.status': 'visible',
        'presentationVideo655.hiddenReason': '',
        'presentationVideo655.hiddenAt': null,
        'presentationVideo655.reviewedAt': now,
      };
    const r = await t.Model.updateOne(
      { _id: t.userId, 'presentationVideo655.url': { $nin: ['', null] } },
      { $set: set },
    );
    video.markChanged655(); // 655 (PAM) — épingles de la PawMap relues
    if (!r.matchedCount) return res.status(404).json({ error: 'Video not found.', code: 'VIDEO_NOT_FOUND' });
    return res.json({ ok: true, status });
  } catch (e) {
    logger.error('[adminPresentationVideos655] état', e);
    return res.status(500).json({ error: 'Unable to update the video.' });
  }
};

router.post('/:role/:userId/hide', requireAdmin, setStatus('hidden'));
router.post('/:role/:userId/show', requireAdmin, setStatus('visible'));

router.delete('/:role/:userId', requireAdmin, async (req, res) => {
  const t = target(req, res);
  if (!t) return undefined;
  try {
    const before = await t.Model.findOneAndUpdate(
      { _id: t.userId },
      { $unset: { presentationVideo655: 1 } },
      { new: false, projection: { presentationVideo655: 1 } },
    ).lean();
    const oldId = before && before.presentationVideo655 && before.presentationVideo655.publicId;
    video.markChanged655(); // 655 (PAM) — épingles de la PawMap relues
    if (!oldId) return res.status(404).json({ error: 'Video not found.', code: 'VIDEO_NOT_FOUND' });
    const removed = await video.destroyStored(oldId);
    await PresentationVideoReport655.deleteMany({ providerRole: t.role, providerId: t.userId });
    return res.json({ ok: true, storageRemoved: removed });
  } catch (e) {
    logger.error('[adminPresentationVideos655] effacement', e);
    return res.status(500).json({ error: 'Unable to delete the video.' });
  }
});

module.exports = router;
