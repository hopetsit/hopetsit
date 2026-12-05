'use strict';
/**
 * 655 (05/12/2026, idée de Daniel) — PRÉSENTATION VIDÉO des gardiens et promeneurs.
 * Contrat partagé app / site / serveur : ~/hopetsit-social/CONTRAT_VIDEO_655.md.
 *
 * Le prestataire envoie une vidéo de 30 s au plus (tolérance 32 s, 60 Mo, mp4 / mov / webm) ; le
 * propriétaire et le public la voient sur la carte du candidat et sur le profil (champ
 * `presentationVideo655`). Stockage : le Cloudinary existant, dossier `presentation_videos_655`,
 * vidéo plafonnée en 720p (1280 px de grand côté), toujours livrée en mp4 (un webm ne se lit pas
 * sur iPhone). Remplacer ou effacer une vidéo l'efface du stockage.
 *
 * Sur le document Sitter / Walker (`presentationVideo655`) :
 *   url, thumbUrl, durationSec, uploadedAt, publicId (JAMAIS renvoyé), status visible|hidden,
 *   hiddenReason, hiddenAt, reviewedAt (dernier passage de l'admin : les signalements plus
 *   anciens sont « traités »).
 *
 * COUPE-CIRCUIT : PRESENTATION_VIDEO_655=off → écriture 404 VIDEO_DISABLED, champ absent partout
 * (y compris dans le profil du prestataire). Allumé par défaut.
 */
const fs = require('fs');
const crypto = require('crypto');

const FOLDER = 'presentation_videos_655';
const MAX_SEC = 30;
const TOLERANCE_SEC = 32;
const MAX_MB = 60;
const MAX_BYTES = MAX_MB * 1024 * 1024;
const DAILY_LIMIT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
const REASON_MAX = 300;
// Au-delà, Cloudinary refuse de transformer une vidéo à l'envoi (traitement synchrone) :
// on stocke alors l'original et la version 720p est fabriquée en tâche de fond (eager_async).
const SYNC_TRANSFORM_MAX_BYTES = 40 * 1024 * 1024;

const ALLOWED_MIME = new Set(['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v']);
const ALLOWED_EXT = new Set(['mp4', 'mov', 'webm', 'm4v']);

const enabled = () => String(process.env.PRESENTATION_VIDEO_655 || '').trim().toLowerCase() !== 'off';

const cloud = () => require('cloudinary').v2;
const DELIVERY = { width: 1280, height: 1280, crop: 'limit', quality: 'auto', video_codec: 'auto' };

const extOf = (name) => String(name || '').toLowerCase().split('.').pop();

/**
 * Le fichier annonce-t-il un type accepté ? (avant toute lecture du contenu)
 * Certains téléphones envoient `application/octet-stream` : l'extension décide alors.
 */
function mimeAccepted(file) {
  if (!file) return false;
  const mime = String(file.mimetype || '').toLowerCase();
  if (ALLOWED_MIME.has(mime)) return true;
  return mime === 'application/octet-stream' && ALLOWED_EXT.has(extOf(file.originalname));
}

/** Les premiers octets sont-ils bien ceux d'une vidéo mp4 / mov (« ftyp », « moov »…) ou webm (EBML) ? */
function magicAccepted(head) {
  if (!head || head.length < 12) return false;
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return true; // webm / mkv
  const box = head.slice(4, 8).toString('latin1');
  return ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].includes(box);
}

function readHead(path) {
  let fd;
  try {
    fd = fs.openSync(path, 'r');
    const buf = Buffer.alloc(16);
    const n = fs.readSync(fd, buf, 0, 16, 0);
    return buf.slice(0, n);
  } catch (_) {
    return Buffer.alloc(0);
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch (_) { /* rien */ }
  }
}

const iso = (d) => {
  if (!d) return null;
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
};

/** Ce que voit un propriétaire / le public : null si absente, masquée ou interrupteur coupé. */
function publicView(v) {
  if (!enabled() || !v || typeof v !== 'object' || !v.url) return null;
  if ((v.status || 'visible') !== 'visible') return null;
  return {
    url: String(v.url),
    thumbUrl: String(v.thumbUrl || ''),
    durationSec: Math.round(Number(v.durationSec) || 0),
    uploadedAt: iso(v.uploadedAt),
  };
}

/** Ce que voit le prestataire lui-même (et l'admin) : + status et hiddenReason. */
function selfView(v) {
  if (!enabled() || !v || typeof v !== 'object' || !v.url) return null;
  return {
    url: String(v.url),
    thumbUrl: String(v.thumbUrl || ''),
    durationSec: Math.round(Number(v.durationSec) || 0),
    uploadedAt: iso(v.uploadedAt),
    status: v.status === 'hidden' ? 'hidden' : 'visible',
    hiddenReason: v.status === 'hidden' ? String(v.hiddenReason || '') : '',
  };
}

/**
 * Appelé par utils/sanitize.sanitizeUser sur CHAQUE objet personne sérialisé. Le champ brut
 * (avec publicId) ne sort jamais : il est remplacé par la vue adaptée, ou retiré.
 */
function applyToSanitized(sanitized, { self = false } = {}) {
  if (!sanitized || typeof sanitized !== 'object') return sanitized;
  if (!Object.prototype.hasOwnProperty.call(sanitized, 'presentationVideo655')) return sanitized;
  const view = self ? selfView(sanitized.presentationVideo655) : publicView(sanitized.presentationVideo655);
  if (view) sanitized.presentationVideo655 = view;
  else delete sanitized.presentationVideo655;
  return sanitized;
}

/** Adresses de lecture (mp4 720p) et de miniature (jpg, 1re image), sans signature ni secret. */
function deliveryUrls(publicId, version) {
  const c = cloud();
  const url = c.url(publicId, {
    secure: true, resource_type: 'video', format: 'mp4', version, transformation: [DELIVERY],
  });
  const thumbUrl = c.url(publicId, {
    secure: true, resource_type: 'video', format: 'jpg', version,
    transformation: [{ start_offset: '0', width: 720, height: 720, crop: 'limit', quality: 'auto' }],
  });
  return { url, thumbUrl };
}

/** Efface une vidéo du stockage (jamais bloquant : une erreur est seulement journalisée). */
async function destroyStored(publicId) {
  if (!publicId) return false;
  try {
    await cloud().uploader.destroy(publicId, { resource_type: 'video', invalidate: true });
    return true;
  } catch (e) {
    require('../utils/logger').warn(`[video655] effacement du stockage impossible : ${e?.message || e}`);
    return false;
  }
}

/** Envoi au stockage. Renvoie { publicId, version, durationSec } ; lève une erreur si le stockage échoue. */
async function uploadToStorage(path, { bytes, userId, role }) {
  const c = cloud();
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    throw new Error('storage_not_configured');
  }
  const base = {
    resource_type: 'video',
    folder: FOLDER,
    public_id: `${role}_${userId}_${crypto.randomBytes(6).toString('hex')}`,
    overwrite: false,
  };
  const asyncOpts = { ...base, eager: [{ ...DELIVERY, format: 'mp4' }], eager_async: true };
  let result;
  if (bytes <= SYNC_TRANSFORM_MAX_BYTES) {
    try {
      result = await c.uploader.upload(path, { ...base, transformation: [{ width: 1280, height: 1280, crop: 'limit' }] });
    } catch (e) {
      const msg = String((e && (e.message || (e.error && e.error.message))) || '');
      if (!/synchronous|too large/i.test(msg)) throw e;
      result = await c.uploader.upload(path, asyncOpts);
    }
  } else {
    result = await c.uploader.upload(path, asyncOpts);
  }
  if (!result || !result.public_id) throw new Error('storage_no_result');
  return { publicId: result.public_id, version: result.version, durationSec: Number(result.duration) };
}

/** Texte libre d'un signalement ou d'un motif : sans balises ni caractères de contrôle, 300 car. au plus. */
function cleanText(v, max = REASON_MAX) {
  return String(v == null ? '' : v)
    .replace(/<[^>]*>/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, max);
}

const modelFor = (role) => (role === 'walker' ? require('../models/Walker') : role === 'sitter' ? require('../models/Sitter') : null);

module.exports = {
  FOLDER,
  MAX_SEC,
  TOLERANCE_SEC,
  MAX_MB,
  MAX_BYTES,
  DAILY_LIMIT,
  DAY_MS,
  REASON_MAX,
  SYNC_TRANSFORM_MAX_BYTES,
  enabled,
  mimeAccepted,
  magicAccepted,
  readHead,
  publicView,
  selfView,
  applyToSanitized,
  deliveryUrls,
  destroyStored,
  uploadToStorage,
  cleanText,
  modelFor,
};
