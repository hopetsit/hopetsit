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

/*
 * 655 (PAM) — ÉPINGLES DE LA PAWMAP (couches /friends/members/nearby et /friends/members/world).
 * Même vue publique que sur les fiches, posée sur la personne et sur chaque rôle prestataire de `roles[]`.
 * La couche monde est servie depuis un cache partagé de 5 min : la vidéo n'y entre PAS, elle est ajoutée à chaque
 * réponse par une lecture groupée (une requête par modèle, gardien puis promeneur, sur les seuls ids absents d'un
 * petit cache de 60 s). Toute écriture (envoi, suppression, masquage ou retour par l'admin) vide ce cache : une
 * vidéo masquée ou effacée ne reste pas affichée (au plus 60 s sur une autre instance du serveur).
 */
const PIN_TTL_MS = 60 * 1000;
const PIN_CACHE_MAX = 20000;
let pinCache = new Map(); // `${role}:${id}` → { at, view }
// ZOE 06/12 — génération : une lecture partie AVANT une écriture ne remplit pas le cache vidé (sinon une vidéo
// masquée pendant la lecture restait servie 60 s : 16 fois sur 20 au banc race655).
let pinGen = 0;

/** À appeler après toute écriture d'une présentation vidéo (jamais bloquant). */
function markChanged655() {
  pinGen += 1;
  pinCache = new Map();
}

const pinKey = (role, id) => `${role}:${String(id)}`;
const OID_RE = /^[a-f0-9]{24}$/i;

/**
 * Vues publiques des prestataires donnés, sans requête par épingle.
 * @param {Array<{id:string, role:string}>} refs  rôles 'sitter' / 'walker' (les autres sont ignorés)
 * @returns {Promise<Map<string, object>>} clé `${role}:${id}` → vue publique (seulement quand il y a une vidéo visible)
 */
async function publicViewsFor(refs, { now = Date.now() } = {}) {
  const out = new Map();
  if (!enabled() || !Array.isArray(refs) || !refs.length) return out;
  const missing = { sitter: new Set(), walker: new Set() };
  for (const r of refs) {
    if (!r || (r.role !== 'sitter' && r.role !== 'walker')) continue;
    const id = String(r.id || '');
    if (!OID_RE.test(id)) continue;
    const hit = pinCache.get(pinKey(r.role, id));
    if (hit && now - hit.at < PIN_TTL_MS) {
      if (hit.view) out.set(pinKey(r.role, id), hit.view);
    } else {
      missing[r.role].add(id);
    }
  }
  const roles = ['sitter', 'walker'].filter((role) => missing[role].size);
  if (roles.length) {
    const gen = pinGen;
    const found = await Promise.all(roles.map((role) => modelFor(role)
      .find({ _id: { $in: [...missing[role]] }, 'presentationVideo655.url': { $nin: ['', null] } })
      .select('presentationVideo655')
      .lean()));
    if (pinCache.size > PIN_CACHE_MAX) pinCache = new Map();
    roles.forEach((role, i) => {
      const views = new Map(found[i].map((d) => [String(d._id), publicView(d.presentationVideo655)]));
      for (const id of missing[role]) {
        const view = views.get(id) || null;
        if (gen === pinGen) pinCache.set(pinKey(role, id), { at: now, view });
        if (view) out.set(pinKey(role, id), view);
      }
    });
  }
  return out;
}

/** Même table, à partir de documents déjà lus (couche « proches » : le champ est dans la requête principale). */
function publicViewsFromDocs(tagged) {
  const out = new Map();
  if (!enabled()) return out;
  for (const t of tagged || []) {
    if (!t || !t.d || (t.role !== 'sitter' && t.role !== 'walker')) continue;
    const v = publicView(t.d.presentationVideo655);
    if (v) out.set(pinKey(t.role, t.d._id), v);
  }
  return out;
}

/** Rôles prestataires d'une épingle (pour publicViewsFor). */
function pinRefs(members) {
  const refs = [];
  for (const m of members || []) {
    const roles = Array.isArray(m && m.roles) && m.roles.length ? m.roles : (m ? [{ id: m.id, role: m.role }] : []);
    for (const r of roles) if (r && (r.role === 'sitter' || r.role === 'walker')) refs.push({ id: r.id, role: r.role });
  }
  return refs;
}

/**
 * Pose `presentationVideo655` sur chaque rôle prestataire de `roles[]` qui en a une, et sur la personne : la vidéo
 * du rôle de l'épingle, sinon celle du premier rôle (ordre de `roles[]`) qui en a une. Champ ABSENT sinon.
 * Ne modifie jamais les objets reçus (la couche monde vient d'un cache partagé) : renvoie de nouveaux objets.
 */
function decoratePins655(members, views) {
  if (!Array.isArray(members) || !views || !views.size) return members;
  return members.map((m) => {
    if (!m || typeof m !== 'object') return m;
    const hasRoles = Array.isArray(m.roles) && m.roles.length;
    let personView = null;
    let changed = false;
    const roles = hasRoles ? m.roles.map((r) => {
      const v = r && views.get(pinKey(r.role, r.id));
      if (!v) return r;
      changed = true;
      if (!personView) personView = v;
      return { ...r, presentationVideo655: v };
    }) : m.roles;
    if (!hasRoles) personView = views.get(pinKey(m.role, m.id)) || null;
    if (!personView && !changed) return m;
    return { ...m, ...(hasRoles ? { roles } : {}), ...(personView ? { presentationVideo655: personView } : {}) };
  });
}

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
  markChanged655,
  publicViewsFor,
  publicViewsFromDocs,
  pinRefs,
  decoratePins655,
  PIN_TTL_MS,
};
