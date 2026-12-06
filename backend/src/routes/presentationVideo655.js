/**
 * 655 (05/12/2026) — PRÉSENTATION VIDÉO, routes du prestataire et du signalement (monté sous /users).
 * Contrat : ~/hopetsit-social/CONTRAT_VIDEO_655.md. Service : services/presentationVideo655.js.
 *
 *   POST   /users/me/presentation-video        (gardien / promeneur, multipart champ `video`)
 *   DELETE /users/me/presentation-video        (gardien / promeneur)
 *   POST   /users/presentation-video/report    (tout utilisateur connecté)
 *
 * Ordre des contrôles d'un envoi : interrupteur → rôle → limite 5 / 24 h (place réservée) → fichier présent → type
 * annoncé → taille (multer coupe à 60 Mo) → premiers octets → stockage → durée (≤ 32 s, sinon la
 * vidéo envoyée est effacée). Le fichier passe par un dossier temporaire du serveur (jamais en
 * mémoire entière ni en base64) et y est toujours effacé.
 */
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const mongoose = require('mongoose');

const { requireAuth, requireRole } = require('../middleware/auth');
const logger = require('../utils/logger');
const video = require('../services/presentationVideo655');
const { PresentationVideoUpload655, PresentationVideoReport655 } = require('../models/PresentationVideo655');

const router = express.Router();

const TMP_DIR = path.join(os.tmpdir(), 'hopetsit-video655');

const fail = (res, status, code, error, extra = {}) => res.status(status).json({ error, code, ...extra });

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      fs.mkdir(TMP_DIR, { recursive: true }, (err) => cb(err, TMP_DIR));
    },
    // Nom aléatoire : le nom envoyé par le téléphone n'est jamais utilisé comme chemin.
    filename: (req, file, cb) => cb(null, `${Date.now()}_${crypto.randomBytes(8).toString('hex')}`),
  }),
  limits: { fileSize: video.MAX_BYTES, files: 1, fields: 5 },
  fileFilter: (req, file, cb) => {
    if (file.fieldname !== 'video') return cb(null, false);
    if (!video.mimeAccepted(file)) {
      const e = new Error('format');
      e.code655 = 'VIDEO_FORMAT';
      return cb(e);
    }
    return cb(null, true);
  },
});

const removeTmp = (file) => {
  if (file && file.path) fs.unlink(file.path, () => {});
};

const disabledGuard = (req, res, next) => (video.enabled()
  ? next()
  : fail(res, 404, 'VIDEO_DISABLED', 'Presentation videos are not available.'));

// ZOE 05/12 — la limite se RÉSERVE avant de recevoir le fichier : compter puis écrire laissait passer une
// rafale (9 envois simultanés → 9 au stockage, mesuré). On écrit d'abord sa place, PUIS on compte toutes les
// places de la fenêtre : au-delà de 5, la place est rendue et l'envoi refusé. Deux envois simultanés se voient
// donc toujours l'un l'autre (jamais plus de 5 acceptés ; au pire une rafale est refusée en entier et il suffit
// de réessayer). Une place rendue (aucun envoi au stockage : pas de fichier, mauvais format…) ne compte pas.
const releaseSlot = async (req) => {
  const slot = req.video655Slot;
  req.video655Slot = null;
  if (slot) await PresentationVideoUpload655.deleteOne({ _id: slot._id, outcome: 'pending' }).catch(() => {});
};

const rateGuard = async (req, res, next) => {
  try {
    const userId = String(req.user.id);
    const since = new Date(Date.now() - video.DAY_MS);
    const slot = await PresentationVideoUpload655.create({ userId, role: req.user.role, outcome: 'pending' });
    const n = await PresentationVideoUpload655.countDocuments({ userId, createdAt: { $gte: since } });
    if (n > video.DAILY_LIMIT) {
      await PresentationVideoUpload655.deleteOne({ _id: slot._id }).catch(() => {});
      return fail(res, 429, 'VIDEO_RATE', 'Too many videos sent today. Try again tomorrow.', { maxPerDay: video.DAILY_LIMIT });
    }
    req.video655Slot = slot;
    return next();
  } catch (e) {
    logger.error('[video655] limite', e);
    return fail(res, 503, 'VIDEO_UPLOAD_FAILED', 'Video upload is unavailable. Please try again later.');
  }
};

const receiveFile = (req, res, next) => {
  upload.single('video')(req, res, async (err) => {
    if (!err) return next();
    removeTmp(req.file);
    await releaseSlot(req);
    if (err.code655 === 'VIDEO_FORMAT') return fail(res, 415, 'VIDEO_FORMAT', 'Unsupported video format. Use mp4, mov or webm.');
    if (err.code === 'LIMIT_FILE_SIZE') return fail(res, 413, 'VIDEO_TOO_LARGE', 'Video too large.', { maxMb: video.MAX_MB });
    if (err.name === 'MulterError') return fail(res, 400, 'VIDEO_REQUIRED', 'Send one video in the "video" field.');
    logger.warn(`[video655] réception : ${err.message || err}`);
    return fail(res, 503, 'VIDEO_UPLOAD_FAILED', 'Video upload is unavailable. Please try again later.');
  });
};

router.post(
  '/me/presentation-video',
  requireAuth,
  requireRole('sitter', 'walker'),
  disabledGuard,
  rateGuard,
  receiveFile,
  async (req, res) => {
    const file = req.file;
    const role = req.user.role;
    const userId = String(req.user.id);
    let logDoc = null;
    let uploaded = null;
    try {
      if (!file) { await releaseSlot(req); return fail(res, 400, 'VIDEO_REQUIRED', 'Send one video in the "video" field.'); }
      if (!video.magicAccepted(video.readHead(file.path))) {
        await releaseSlot(req);
        return fail(res, 415, 'VIDEO_FORMAT', 'Unsupported video format. Use mp4, mov or webm.');
      }
      const Model = video.modelFor(role);
      const exists = await Model.exists({ _id: userId });
      if (!exists) { await releaseSlot(req); return fail(res, 404, 'USER_NOT_FOUND', 'Account not found.'); }

      // Chaque envoi au stockage compte dans la limite (réussi, trop long ou en échec) : la place
      // réservée par rateGuard devient l'entrée du journal.
      logDoc = req.video655Slot;
      req.video655Slot = null;
      try {
        uploaded = await video.uploadToStorage(file.path, { bytes: file.size, userId, role });
      } catch (e) {
        logger.error(`[video655] envoi au stockage : ${e?.message || e}`);
        await PresentationVideoUpload655.updateOne({ _id: logDoc._id }, { $set: { outcome: 'failed' } }).catch(() => {});
        return fail(res, 503, 'VIDEO_UPLOAD_FAILED', 'Video upload failed. Please try again later.');
      }

      const dur = Number(uploaded.durationSec);
      if (!Number.isFinite(dur) || dur <= 0) {
        await video.destroyStored(uploaded.publicId);
        await PresentationVideoUpload655.updateOne({ _id: logDoc._id }, { $set: { outcome: 'failed' } }).catch(() => {});
        return fail(res, 503, 'VIDEO_UPLOAD_FAILED', 'Video upload failed. Please try again later.');
      }
      if (dur > video.TOLERANCE_SEC) {
        await video.destroyStored(uploaded.publicId);
        await PresentationVideoUpload655.updateOne({ _id: logDoc._id }, { $set: { outcome: 'too_long' } }).catch(() => {});
        return fail(res, 422, 'VIDEO_TOO_LONG', 'Video too long.', { maxSec: video.MAX_SEC });
      }

      const { url, thumbUrl } = video.deliveryUrls(uploaded.publicId, uploaded.version);
      const next = {
        url,
        thumbUrl,
        durationSec: Math.min(video.MAX_SEC, Math.round(dur)),
        uploadedAt: new Date(),
        publicId: uploaded.publicId,
        status: 'visible',
        hiddenReason: '',
        hiddenAt: null,
        reviewedAt: null,
      };
      // Lecture de l'ancienne ET écriture de la nouvelle en une opération : l'ancienne est
      // ensuite effacée du stockage (jamais deux vidéos stockées pour un même compte).
      const before = await Model.findOneAndUpdate(
        { _id: userId },
        { $set: { presentationVideo655: next } },
        { new: false, projection: { presentationVideo655: 1 } },
      ).lean();
      video.markChanged655(); // 655 (PAM) — épingles de la PawMap relues
      if (!before) {
        // compte supprimé pendant l'envoi : rien ne doit rester stocké
        await video.destroyStored(uploaded.publicId);
        return fail(res, 404, 'USER_NOT_FOUND', 'Account not found.');
      }
      const oldId = before.presentationVideo655 && before.presentationVideo655.publicId;
      if (oldId && oldId !== uploaded.publicId) {
        await video.destroyStored(oldId);
        // les signalements visaient l'ancienne vidéo : ils partent avec elle
        await PresentationVideoReport655.deleteMany({ providerRole: role, providerId: userId, videoKey: oldId }).catch(() => {});
      }
      await PresentationVideoUpload655.updateOne({ _id: logDoc._id }, { $set: { outcome: 'ok' } }).catch(() => {});
      logger.info({ userId, role, durationSec: next.durationSec, bytes: file.size }, '[video655] vidéo ajoutée');
      return res.status(201).json({ presentationVideo655: video.selfView(next) });
    } catch (e) {
      logger.error('[video655] envoi', e);
      await releaseSlot(req); // erreur avant l'envoi au stockage : la place n'est pas comptée
      if (uploaded && uploaded.publicId) await video.destroyStored(uploaded.publicId);
      return fail(res, 503, 'VIDEO_UPLOAD_FAILED', 'Video upload failed. Please try again later.');
    } finally {
      removeTmp(file);
    }
  },
);

router.delete('/me/presentation-video', requireAuth, requireRole('sitter', 'walker'), disabledGuard, async (req, res) => {
  try {
    const Model = video.modelFor(req.user.role);
    const before = await Model.findOneAndUpdate(
      { _id: String(req.user.id) },
      { $unset: { presentationVideo655: 1 } },
      { new: false, projection: { presentationVideo655: 1 } },
    ).lean();
    const oldId = before && before.presentationVideo655 && before.presentationVideo655.publicId;
    video.markChanged655(); // 655 (PAM) — épingles de la PawMap relues
    if (oldId) {
      await video.destroyStored(oldId);
      await PresentationVideoReport655.deleteMany({ providerRole: req.user.role, providerId: String(req.user.id), videoKey: oldId }).catch(() => {});
      logger.info({ userId: String(req.user.id), role: req.user.role }, '[video655] vidéo supprimée');
    }
    return res.json({ ok: true });
  } catch (e) {
    logger.error('[video655] suppression', e);
    return res.status(500).json({ error: 'Unable to delete the video. Please try again later.' });
  }
});

router.post('/presentation-video/report', requireAuth, disabledGuard, async (req, res) => {
  try {
    const body = req.body || {};
    const role = String(body.role || '').trim().toLowerCase();
    const userId = String(body.userId || '').trim();
    if (!['sitter', 'walker'].includes(role) || !mongoose.Types.ObjectId.isValid(userId)) {
      return fail(res, 400, 'VIDEO_REPORT_INVALID', 'role (sitter|walker) and userId are required.');
    }
    if (userId === String(req.user.id)) {
      return fail(res, 400, 'VIDEO_REPORT_SELF', 'You cannot report your own video.');
    }
    const doc = await video.modelFor(role).findById(userId).select('presentationVideo655').lean();
    const v = doc && doc.presentationVideo655;
    if (!video.publicView(v) || !v.publicId) return fail(res, 404, 'VIDEO_NOT_FOUND', 'Video not found.');
    const reason = video.cleanText(body.reason);
    const key = { reporterId: String(req.user.id), providerRole: role, providerId: userId, videoKey: v.publicId };
    // contrôle explicite (l'index unique reste le filet en cas de double clic simultané)
    if (await PresentationVideoReport655.exists(key)) return res.status(200).json({ ok: true, already: true });
    try {
      await PresentationVideoReport655.create({ ...key, reporterRole: String(req.user.role || ''), reason });
    } catch (e) {
      if (e && e.code === 11000) return res.status(200).json({ ok: true, already: true });
      throw e;
    }
    return res.status(201).json({ ok: true });
  } catch (e) {
    logger.error('[video655] signalement', e);
    return res.status(500).json({ error: 'Unable to send the report. Please try again later.' });
  }
});

module.exports = router;
