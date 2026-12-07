'use strict';
/**
 * 657 (07/12/2026) — VIDÉOS DE LA GALERIE DE L'ANIMAL : ENVOI DIRECT AU STOCKAGE.
 *
 * Avant : PUT /pets/:id/media fait passer le fichier PAR le serveur, en mémoire, 10 Mo au plus (multer). Une vidéo
 * d'iPhone dépasse vite, et l'envoi en 4G dépasse le délai de 30 s de l'app. Cette voie RESTE en place, inchangée,
 * pour les apps en vente (654, 655, 656).
 *
 * Voie directe (app ≥ 657), en trois temps — contrat : ~/hopetsit-social/CONTRAT_657.md :
 *   1. POST /pets/:id/media/sign   → une signature Cloudinary pour UN fichier, à un emplacement imposé
 *      (petsinsta/pets/<animal>/v657/<nom tiré au sort>), vidéo seulement, formats imposés, sans écrasement.
 *      Le secret du stockage ne sort jamais du serveur ; la clé publique d'envoi (api_key) n'est pas un secret.
 *   2. l'app envoie le fichier directement à Cloudinary avec ces champs ;
 *   3. POST /pets/:id/media/attach → le serveur relit le fichier AUPRÈS DE CLOUDINARY (existe, est une vidéo, est à
 *      l'emplacement signé pour cet animal, ≤ 60 Mo, ≤ 60 s), puis l'ajoute à `pet.videos`. Hors limites : le fichier
 *      est effacé du stockage et la demande refusée. 5 vidéos au plus par animal.
 * « Durée courte » : Cloudinary accepte une signature pendant 1 h (règle de Cloudinary, non réglable) ; le jeton
 * `uploadToken` du serveur, lui, n'est valable que 15 minutes : passé ce délai, le fichier ne peut plus être rattaché.
 * Visibilité : la vidéo suit la règle existante des animaux (utils/petPrivate655 : un lecteur « carte » ne reçoit
 * aucune vidéo).
 * Coupe-circuit sans republier : PET_VIDEO_DIRECT_657=off (les deux routes répondent 404 DIRECT_UPLOAD_OFF,
 * l'app repasse par l'ancienne voie).
 *
 * Complément B de BOB (07/12) — PAS DE FUITE DE STOCKAGE. Chaque signature est notée (models/PetVideoUpload657) ;
 * un passage de nettoyage (au démarrage puis toutes les 6 h, 50 fichiers au plus par passage) efface du stockage les
 * fichiers signés depuis plus de 2 h et jamais rattachés, après avoir vérifié qu'aucune fiche ne les référence.
 * Marge : le jeton de rattachement n'est valable que 15 minutes, un fichier de 2 h ne peut donc plus être rattaché.
 * Coupe-circuit du nettoyage : PET_VIDEO_CLEANUP_657=off (les traces continuent d'être écrites).
 * Adresse de lecture : toujours la version mp4 / H.264 720p (lisible partout, Android compris), jamais l'original
 * `.mov` ; tant que Cloudinary la fabrique (grosse vidéo), cette adresse répond 423 puis 200 sans changer.
 */
const crypto = require('crypto');
const logger = require('../utils/logger');

const MAX_MB = 60;
const MAX_BYTES = MAX_MB * 1024 * 1024;
const MAX_SEC = 60;
const TOLERANCE_SEC = 62; // une vidéo « de 60 s » d'un téléphone mesure souvent 60,0x s
const MAX_VIDEOS = 5;
const TOKEN_TTL_MS = 15 * 60 * 1000;
const SIGN_PER_HOUR = 12;
const FORMATS = ['mp4', 'mov', 'm4v', 'webm'];
const SYNC_TRANSFORM_MAX_BYTES = 40 * 1024 * 1024; // au-delà, Cloudinary ne transforme pas à la demande
const DELIVERY = { width: 1280, height: 1280, crop: 'limit', quality: 'auto', video_codec: 'h264' }; // mp4 + H.264 : lisible partout
const ORPHAN_AFTER_MS = 2 * 3600 * 1000;
const CLEAN_BATCH = 50;
const CLEAN_EVERY_MS = 6 * 3600 * 1000;
const CLEAN_MAX_TRIES = 30; // ~7 jours de passages ; au-delà la ligne est laissée (visible dans la lecture admin)

const enabled = () => String(process.env.PET_VIDEO_DIRECT_657 || '').trim().toLowerCase() !== 'off';
const cleanupEnabled = () => String(process.env.PET_VIDEO_CLEANUP_657 || '').trim().toLowerCase() !== 'off';
const Upload = () => require('../models/PetVideoUpload657');
/** Note l'état d'un envoi (jamais bloquant pour la réponse à l'app, sauf à la signature). */
async function track(publicId, set) {
  try { await Upload().updateOne({ publicId }, { $set: set }); } catch (e) {
    logger.warn(`[petVideo657] trace non écrite : ${e && e.message ? e.message : e}`);
  }
}
const cloud = () => require('cloudinary').v2;
const configured = () => !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
const OID = /^[a-f0-9]{24}$/i;

class Refusal extends Error {
  constructor(status, code, message, extra) { super(message); this.status = status; this.code = code; this.extra = extra || {}; }
}
const refuse = (status, code, message, extra) => new Refusal(status, code, message, extra);

const folderFor = (petId) => `petsinsta/pets/${String(petId)}/v657`;
const V657_PUBLIC_ID = /^petsinsta\/pets\/[a-f0-9]{24}\/v657\/v_[a-f0-9]{16}$/; // seul nom que sign() fabrique
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tokenKey = () => crypto.createHash('sha256').update(`petvideo657|${process.env.JWT_SECRET || ''}`).digest();

/** Jeton du serveur : lie l'animal, le propriétaire, l'emplacement et l'heure limite. Illisible sans JWT_SECRET. */
function makeToken({ petId, ownerId, publicId, exp }) {
  const payload = b64u(JSON.stringify({ p: String(petId), o: String(ownerId), i: publicId, e: exp }));
  const mac = b64u(crypto.createHmac('sha256', tokenKey()).update(payload).digest());
  return `${payload}.${mac}`;
}
function readToken(token) {
  if (typeof token !== 'string' || token.length > 600) return null;
  const [payload, mac] = token.split('.');
  if (!payload || !mac) return null;
  const good = b64u(crypto.createHmac('sha256', tokenKey()).update(payload).digest());
  const a = Buffer.from(mac); const b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const j = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    if (!j || typeof j.p !== 'string' || typeof j.o !== 'string' || typeof j.i !== 'string' || !Number.isFinite(j.e)) return null;
    return { petId: j.p, ownerId: j.o, publicId: j.i, exp: j.e };
  } catch (_) { return null; }
}

// Limite en mémoire : 12 signatures par heure et par propriétaire (une signature = un fichier possible au stockage).
const signs = new Map();
function signAllowed(ownerId, now) {
  const w = Math.floor(now / 3600000);
  const b = signs.get(ownerId);
  if (!b || b.w !== w) { signs.set(ownerId, { w, n: 1 }); if (signs.size > 5000) for (const [k, v] of signs) if (v.w !== w) signs.delete(k); return true; }
  if (b.n >= SIGN_PER_HOUR) return false;
  b.n += 1;
  return true;
}
const resetLimits = () => signs.clear(); // tests

async function ownedPet(petId, ownerId) {
  if (!OID.test(String(petId || ''))) throw refuse(400, 'INVALID_PET_ID', 'Invalid pet id.');
  const Pet = require('../models/Pet');
  const pet = await Pet.findOne({ _id: petId, ownerId });
  if (!pet) throw refuse(404, 'PET_NOT_FOUND', 'Pet not found or you do not have permission to edit this pet.');
  return pet;
}

const limitsView = () => ({ maxBytes: MAX_BYTES, maxMb: MAX_MB, maxSeconds: MAX_SEC, maxVideos: MAX_VIDEOS, formats: FORMATS });

/** POST /pets/:id/media/sign */
async function sign({ petId, ownerId, kind }, deps = {}) {
  const now = deps.now || Date.now();
  if (!enabled()) throw refuse(404, 'DIRECT_UPLOAD_OFF', 'Direct upload is not available.');
  if (kind !== undefined && kind !== null && kind !== '' && kind !== 'video') throw refuse(400, 'VIDEO_ONLY', 'Only videos can be sent this way.');
  const pet = await ownedPet(petId, ownerId);
  const count = Array.isArray(pet.videos) ? pet.videos.length : 0;
  if (count >= MAX_VIDEOS) throw refuse(409, 'VIDEO_LIMIT', `This pet already has ${MAX_VIDEOS} videos.`, { maxVideos: MAX_VIDEOS, videos: count });
  if (!configured()) throw refuse(503, 'STORAGE_UNAVAILABLE', 'Storage is not available.');
  if (!signAllowed(String(ownerId), now)) throw refuse(429, 'TOO_MANY', 'Too many uploads. Try again later.', { retryAfterSeconds: 3600 - Math.floor((now % 3600000) / 1000) });

  const c = cloud();
  const publicId = `${folderFor(pet._id)}/v_${crypto.randomBytes(8).toString('hex')}`;
  const fields = {
    timestamp: Math.floor(now / 1000),
    public_id: publicId,
    overwrite: 'false',
    allowed_formats: FORMATS.join(','),
    // Version 720p mp4 fabriquée en tâche de fond : c'est elle que l'app lira.
    eager: `${c.utils.generate_transformation_string({ ...DELIVERY })}/mp4`,
    eager_async: 'true',
  };
  const signature = c.utils.api_sign_request(fields, process.env.CLOUDINARY_API_SECRET);
  const exp = now + TOKEN_TTL_MS;
  // Trace écrite AVANT de rendre la signature : sans trace, pas de signature (sinon un fichier pourrait rester au
  // stockage sans que personne le sache).
  await Upload().create({ publicId, petId: pet._id, ownerId, state: 'signed', signedAt: new Date(now) });
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/video/upload`,
    method: 'POST',
    fileField: 'file',
    fields: { ...fields, timestamp: String(fields.timestamp), api_key: process.env.CLOUDINARY_API_KEY, signature },
    publicId,
    uploadToken: makeToken({ petId: pet._id, ownerId, publicId, exp }),
    expiresAt: new Date(exp).toISOString(),
    limits: limitsView(),
    videos: count,
  };
}

async function destroyQuietly(publicId) {
  try { await cloud().uploader.destroy(publicId, { resource_type: 'video', invalidate: true }); return true; } catch (e) {
    logger.warn(`[petVideo657] effacement du stockage impossible : ${e && e.message ? e.message : e}`);
    return false;
  }
}

/** POST /pets/:id/media/attach */
async function attach({ petId, ownerId, uploadToken }, deps = {}) {
  const now = deps.now || Date.now();
  if (!enabled()) throw refuse(404, 'DIRECT_UPLOAD_OFF', 'Direct upload is not available.');
  const t = readToken(uploadToken);
  if (!t) throw refuse(400, 'INVALID_TOKEN', 'Invalid upload token.');
  if (t.petId !== String(petId) || t.ownerId !== String(ownerId)) throw refuse(403, 'TOKEN_MISMATCH', 'This upload does not belong to this pet.');
  if (!t.publicId.startsWith(`${folderFor(petId)}/v_`) || !/^[A-Za-z0-9_/]+$/.test(t.publicId)) throw refuse(400, 'INVALID_TOKEN', 'Invalid upload token.');
  const pet = await ownedPet(petId, ownerId);
  const list = Array.isArray(pet.videos) ? pet.videos : [];
  const already = list.find((v) => v && v.publicId === t.publicId);
  const view = (v, extra) => ({ video: { url: v.url, publicId: v.publicId, uploadedAt: v.uploadedAt }, videos: (pet.videos || []).length, limits: limitsView(), ...extra });
  // Rejouée (réseau coupé après l'envoi) : même réponse, rien n'est ajouté deux fois.
  if (already) {
    await track(t.publicId, { state: 'attached', stored: true });
    return view(already, { alreadyAttached: true, processing: false });
  }
  if (now > t.exp) throw refuse(410, 'SIGNATURE_EXPIRED', 'This upload has expired. Start again.');
  if (!configured()) throw refuse(503, 'STORAGE_UNAVAILABLE', 'Storage is not available.');

  let r;
  try {
    r = await cloud().api.resource(t.publicId, { resource_type: 'video', type: 'upload', media_metadata: true });
  } catch (e) {
    const http = (e && (e.http_code || (e.error && e.error.http_code))) || 0;
    if (http === 404) throw refuse(404, 'FILE_NOT_FOUND', 'The file was not received by the storage.');
    logger.warn(`[petVideo657] lecture du stockage impossible : ${(e && (e.message || (e.error && e.error.message))) || e}`);
    throw refuse(503, 'STORAGE_UNAVAILABLE', 'Storage is not available.');
  }
  if (!r || r.public_id !== t.publicId) throw refuse(404, 'FILE_NOT_FOUND', 'The file was not received by the storage.');
  const bytes = Number(r.bytes);
  const duration = Number(r.duration);
  // Refus : le fichier est effacé du stockage ; si l'effacement échoue, la trace garde `stored: true` et le nettoyage réessaie.
  const bad = async (status, code, message, extra) => {
    const gone = await destroyQuietly(t.publicId);
    await track(t.publicId, { state: 'rejected', rejectedAt: new Date(now), rejectCode: code, stored: !gone });
    throw refuse(status, code, message, extra);
  };
  if (r.resource_type !== 'video' || (r.type && r.type !== 'upload')) await bad(422, 'NOT_A_VIDEO', 'This file is not a video.');
  // Un fichier sans image (son seul) ou illisible : pas de largeur, pas de durée.
  if (r.is_audio === true || !(Number(r.width) > 0) || !(duration > 0)) await bad(422, 'NOT_A_VIDEO', 'This file is not a video.');
  if (!FORMATS.includes(String(r.format || '').toLowerCase())) await bad(422, 'FORMAT_REFUSED', 'This video format is not accepted.', { formats: FORMATS });
  if (!(bytes > 0) || bytes > MAX_BYTES) await bad(413, 'VIDEO_TOO_LARGE', `The video is larger than ${MAX_MB} MB.`, { maxBytes: MAX_BYTES, bytes });
  if (duration > TOLERANCE_SEC) await bad(422, 'VIDEO_TOO_LONG', `The video is longer than ${MAX_SEC} seconds.`, { maxSeconds: MAX_SEC, seconds: Math.round(duration) });

  // Relu juste avant d'écrire : deux envois en même temps ne dépassent pas 5 vidéos.
  const Pet = require('../models/Pet');
  const c = cloud();
  const mp4 = c.url(t.publicId, { secure: true, resource_type: 'video', format: 'mp4', version: r.version, transformation: [{ ...DELIVERY }] });
  const derivedReady = Array.isArray(r.derived) && r.derived.some((d) => d && /mp4/i.test(String(d.format || '')));
  // Grosse vidéo dont la version 720p est encore en fabrication (demandée à l'envoi, `eager_async`) : l'adresse
  // enregistrée reste la version mp4 / H.264 — la seule lisible partout. Elle répond 423 quelques instants, puis 200.
  const processing = !derivedReady && bytes > SYNC_TRANSFORM_MAX_BYTES;
  const entry = { url: mp4, publicId: t.publicId, uploadedAt: new Date(now) };
  const upd = await Pet.updateOne(
    { _id: pet._id, ownerId, 'videos.publicId': { $ne: t.publicId }, [`videos.${MAX_VIDEOS - 1}`]: { $exists: false } },
    { $push: { videos: entry } },
  );
  if (!upd || !upd.modifiedCount) {
    const fresh = await Pet.findOne({ _id: pet._id, ownerId }).select('videos').lean();
    const again = fresh && (fresh.videos || []).find((v) => v && v.publicId === t.publicId);
    if (again) { pet.videos = fresh.videos; await track(t.publicId, { state: 'attached', stored: true }); return view(again, { alreadyAttached: true, processing: false }); }
    await bad(409, 'VIDEO_LIMIT', `This pet already has ${MAX_VIDEOS} videos.`, { maxVideos: MAX_VIDEOS, videos: fresh ? (fresh.videos || []).length : MAX_VIDEOS });
  }
  pet.videos = list.concat([entry]);
  await track(t.publicId, { state: 'attached', attachedAt: new Date(now), stored: true });
  const thumbUrl = c.url(t.publicId, { secure: true, resource_type: 'video', format: 'jpg', version: r.version,
    transformation: [{ start_offset: '0', width: 720, height: 720, crop: 'limit', quality: 'auto' }] });
  return view(entry, {
    alreadyAttached: false,
    processing,
    playUrl: mp4, // = video.url : mp4 / H.264 720p (prête tout de suite pour une petite vidéo, après traitement pour une grosse)
    originalUrl: String(r.secure_url || ''), // fichier d'origine (souvent .mov) : dépannage pendant `processing`, iPhone seulement
    thumbUrl,
    bytes,
    seconds: Math.round(duration * 10) / 10,
  });
}

// ── Nettoyage des envois jamais rattachés ──
let cleaning = false;
let lastRun = null;
let timer = null;

/**
 * Un passage : au plus 50 lignes, chacune traitée UNE fois (jamais de boucle). Ne lève jamais.
 * Candidats : `signed` depuis plus de 2 h, ou `rejected` dont le fichier n'a pas pu être effacé.
 * Pour chacun : (1) la ligne est réservée (une seule instance la traite) ; (2) si une fiche d'animal référence ce
 * fichier, il est marqué `attached` et JAMAIS effacé ; (3) sinon il est effacé du stockage. Une erreur du stockage
 * laisse la ligne en l'état : elle est reprise au passage suivant (30 essais au plus).
 */
async function cleanupOrphans657(deps = {}) {
  const now = deps.now || Date.now();
  if (!cleanupEnabled()) return { skipped: 'off' };
  if (cleaning) return { skipped: 'running' };
  cleaning = true;
  const out = { at: new Date(now), examined: 0, cleaned: 0, notFound: 0, keptAttached: 0, errors: 0 };
  try {
    if (!configured()) { out.skipped = 'storage_not_configured'; return out; }
    const M = Upload();
    const Pet = require('../models/Pet');
    const due = {
      $and: [
        { $or: [
          { state: 'signed', signedAt: { $lte: new Date(now - ORPHAN_AFTER_MS) } },
          { state: 'rejected', stored: true },
        ] },
        { cleanTries: { $lt: CLEAN_MAX_TRIES } },
        { $or: [{ claimedUntil: null }, { claimedUntil: { $lte: new Date(now) } }] },
      ],
    };
    // Les jamais essayés d'abord : une ligne qui échoue sans cesse ne bloque pas les autres.
    const rows = await M.find(due).sort({ cleanTries: 1, signedAt: 1 }).limit(CLEAN_BATCH).select('_id').lean();
    for (const row of rows) {
      // eslint-disable-next-line no-await-in-loop
      const doc = await M.findOneAndUpdate({ _id: row._id, ...due }, { $set: { claimedUntil: new Date(now + 15 * 60 * 1000), lastTryAt: new Date(now) } }, { new: true }).lean();
      if (!doc) continue; // prise par une autre instance, ou rattachée entre-temps
      out.examined += 1;
      try {
        // ZOE 07/12 : n'effacer QUE ce que la signature a pu créer (dossier v657 d'un animal, nom v_ + 16 hexadécimaux).
        // Les traces ne sont écrites que par sign(), mais une trace fausse (bogue futur, import manuel) ne doit jamais
        // effacer la photo ou la vidéo de quelqu'un : la ligne est mise de côté, sans appel au stockage.
        if (!V657_PUBLIC_ID.test(String(doc.publicId || ''))) {
          // eslint-disable-next-line no-await-in-loop
          await M.updateOne({ _id: doc._id }, { $set: { cleanTries: CLEAN_MAX_TRIES, lastError: 'emplacement hors du dossier v657 : non effacé', claimedUntil: null } });
          out.skippedForeign = (out.skippedForeign || 0) + 1;
          continue;
        }
        // Dernière vérification : aucune fiche ne doit référencer ce fichier.
        // eslint-disable-next-line no-await-in-loop
        const used = await Pet.exists({ 'videos.publicId': doc.publicId });
        if (used) {
          // eslint-disable-next-line no-await-in-loop
          await M.updateOne({ _id: doc._id }, { $set: { state: 'attached', stored: true, claimedUntil: null } });
          out.keptAttached += 1;
          continue;
        }
        // eslint-disable-next-line no-await-in-loop
        const res = await cloud().uploader.destroy(doc.publicId, { resource_type: 'video', invalidate: true });
        const result = String((res && res.result) || '');
        if (result !== 'ok' && result !== 'not found') throw new Error(`réponse inattendue du stockage : ${result || 'vide'}`);
        const set = { stored: false, cleanedAt: new Date(now), cleanFound: result === 'ok', claimedUntil: null, lastError: '' };
        if (doc.state === 'signed') set.state = 'cleaned';
        // eslint-disable-next-line no-await-in-loop
        await M.updateOne({ _id: doc._id }, { $set: set });
        if (result === 'ok') out.cleaned += 1; else out.notFound += 1;
      } catch (e) {
        out.errors += 1;
        const msg = String((e && (e.message || (e.error && e.error.message))) || e).replace(/[\r\n]+/g, ' ').slice(0, 160);
        // eslint-disable-next-line no-await-in-loop
        await M.updateOne({ _id: doc._id }, { $inc: { cleanTries: 1 }, $set: { lastError: msg, claimedUntil: null } }).catch(() => {});
      }
    }
    if (out.cleaned || out.errors || out.keptAttached) {
      logger.info(`[petVideo657] nettoyage : ${out.cleaned} fichier(s) orphelin(s) effacé(s) du stockage, ${out.notFound} déjà absent(s), ${out.keptAttached} rattaché(s) gardé(s), ${out.errors} erreur(s) à reprendre`);
    }
    return out;
  } catch (e) {
    out.failed = String(e && e.message ? e.message : e).slice(0, 160);
    logger.warn(`[petVideo657] nettoyage interrompu : ${out.failed}`);
    return out;
  } finally {
    cleaning = false;
    lastRun = out;
  }
}

/** Démarrage (index.js) : un passage 2 minutes après le lancement, puis toutes les 6 h. Une seule minuterie. */
let firstTimer = null;
function startCleanupScheduler657() {
  if (timer) return;
  firstTimer = setTimeout(() => { firstTimer = null; cleanupOrphans657().catch(() => {}); }, 2 * 60 * 1000);
  if (firstTimer.unref) firstTimer.unref();
  timer = setInterval(() => { cleanupOrphans657().catch(() => {}); }, CLEAN_EVERY_MS);
  if (timer.unref) timer.unref();
}
// ZOE 07/12 : l'arrêt annule aussi le premier passage (2 min) s'il n'a pas encore eu lieu.
function stopCleanupScheduler657() { if (firstTimer) { clearTimeout(firstTimer); firstTimer = null; } if (timer) { clearInterval(timer); timer = null; } }

/** GET /admin/pet-video-uploads-657 — compteurs par état, orphelins en attente, derniers effacements. */
async function adminState657(deps = {}) {
  const now = deps.now || Date.now();
  const M = Upload();
  const [byState, waiting, stuck, lastCleaned, lastErrors] = await Promise.all([
    M.aggregate([{ $group: { _id: '$state', n: { $sum: 1 } } }]),
    M.countDocuments({ state: 'signed', signedAt: { $lte: new Date(now - ORPHAN_AFTER_MS) } }),
    M.countDocuments({ $or: [{ state: 'signed' }, { state: 'rejected', stored: true }], cleanTries: { $gte: CLEAN_MAX_TRIES } }),
    M.find({ cleanedAt: { $ne: null } }).sort({ cleanedAt: -1 }).limit(20).select('publicId petId ownerId state signedAt cleanedAt cleanFound rejectCode').lean(),
    M.find({ cleanTries: { $gt: 0 }, stored: true, state: { $in: ['signed', 'rejected'] } }).sort({ lastTryAt: -1 }).limit(20).select('publicId petId state signedAt cleanTries lastTryAt lastError').lean(),
  ]);
  const counts = { signed: 0, attached: 0, rejected: 0, cleaned: 0 };
  for (const r of byState) if (r._id in counts) counts[r._id] = r.n;
  return {
    enabled: enabled(),
    cleanupEnabled: cleanupEnabled(),
    counts, // sur 30 jours (les traces plus anciennes sont effacées)
    waitingCleanup: waiting, // signés depuis plus de 2 h, pas encore traités
    givenUp: stuck, // 30 essais sans succès : à regarder à la main
    orphanAfterHours: ORPHAN_AFTER_MS / 3600000,
    everyHours: CLEAN_EVERY_MS / 3600000,
    batch: CLEAN_BATCH,
    lastRun, // dernier passage de CETTE instance du serveur (null depuis le redémarrage si aucun)
    lastCleaned,
    lastErrors,
  };
}

/** Réponse d'erreur commune des deux routes. */
function sendError(res, e) {
  if (e instanceof Refusal) return res.status(e.status).json({ error: e.message, code: e.code, ...e.extra });
  if (e && e.name === 'CastError') return res.status(400).json({ error: 'Invalid pet id.', code: 'INVALID_PET_ID' });
  logger.error('[petVideo657]', e);
  return res.status(500).json({ error: 'Unable to process the video. Please try again later.', code: 'SERVER_ERROR' });
}

module.exports = {
  enabled, sign, attach, sendError, makeToken, readToken, resetLimits, folderFor, limitsView,
  cleanupEnabled, cleanupOrphans657, startCleanupScheduler657, stopCleanupScheduler657, adminState657,
  ORPHAN_AFTER_MS, CLEAN_BATCH, CLEAN_EVERY_MS, CLEAN_MAX_TRIES,
  MAX_BYTES, MAX_MB, MAX_SEC, MAX_VIDEOS, TOKEN_TTL_MS, SIGN_PER_HOUR, FORMATS,
};
