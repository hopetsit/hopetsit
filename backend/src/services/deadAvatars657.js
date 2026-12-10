'use strict';
/**
 * 657 (07/12/2026) — PHOTOS DE PROFIL MORTES. Mesuré le 07/12 : 2 photos de profil sur 40 répondent 404 au stockage
 * (l'ancien espace Cloudinary a été fermé en octobre) → profil sans photo sur la PawMap, et 8 s d'attente par photo
 * dans l'app.
 *
 *  - scan() : lecture ADMIN (GET /admin/dead-avatars-657). Un échantillon plafonné de profils avec photo, une requête
 *    HEAD par adresse, 10 en parallèle au plus, 6 s au plus par adresse. Une photo est « morte » seulement si le
 *    stockage répond 404 ou 410 ; un délai dépassé, une erreur 5xx ou un refus 403 ne prouvent rien (« inconnu »).
 *  - Les adresses mortes trouvées sont gardées EN MÉMOIRE (24 h, 5 000 au plus) ; /friends/members/world et
 *    /friends/members/nearby renvoient alors `avatar: ''` pour elles (l'app affiche l'initiale au lieu d'attendre).
 *  - AUCUNE écriture en base, aucun nettoyage automatique : la liste seulement. La mémoire repart de zéro à chaque
 *    redémarrage du serveur ; il faut relancer la lecture pour la remplir.
 * Coupe-circuit sans republier : DEAD_AVATARS_657=off (les deux routes de la carte renvoient les adresses telles quelles).
 */
const logger = require('../utils/logger');

const DEAD_TTL_MS = 24 * 3600 * 1000;
const MAX_DEAD = 5000;
const MAX_SCAN = 600;
const DEFAULT_SCAN = 150;
const PARALLEL = 10;
const TIMEOUT_MS = 6000;

const enabled = () => String(process.env.DEAD_AVATARS_657 || '').trim().toLowerCase() !== 'off';
const dead = new Map(); // adresse → { at, status }
let running = false;
let lastScan = null;

const urlOf = (a) => { const u = (a && (typeof a === 'object' ? a.url : a)) || ''; return typeof u === 'string' ? u.trim() : ''; };

/**
 * Adresse que le serveur accepte d'interroger : https, port standard, sans identifiants, et UNIQUEMENT chez les deux
 * stockages des photos de profil (relevé en production le 07/12 : 252 photos chez Cloudinary, 129 chez Google, aucune
 * ailleurs). ZOE 07/12 : la liste d'hôtes remplace le filtre « nom public » — un nom comme « 127.0.0.1.nip.io » ou
 * « x.localtest.me » se résout sur la machine elle-même, le serveur ne doit jamais l'interroger.
 */
const PHOTO_HOSTS_657 = [/^res\.cloudinary\.com$/, /^[a-z0-9-]+\.googleusercontent\.com$/];
function checkable(u) {
  try {
    const x = new URL(u);
    if (x.protocol !== 'https:' || x.port !== '' || x.username || x.password) return false;
    const h = x.hostname.toLowerCase();
    return PHOTO_HOSTS_657.some((rx) => rx.test(h));
  } catch (_) { return false; }
}

function isDead(url) {
  if (!enabled() || !url || !dead.size) return false;
  const e = dead.get(url);
  if (!e) return false;
  if (Date.now() - e.at > DEAD_TTL_MS) { dead.delete(url); return false; }
  return true;
}

/** Membres de la carte : une photo connue morte part vide (copie de l'entrée, le cache partagé n'est pas modifié). */
/**
 * 10/12/2026 (BOB, Daniel : « 3 nouvelles erreurs, vérifie ») — VIGNETTES DE LA CARTE ALLÉGÉES. Mesuré le 10/12 : les
 * photos de profil Cloudinary sont servies en 1 600 px (médiane 136 Ko, jusqu'à 558 Ko) pour une épingle de la taille
 * d'un pouce ; l'app les télécharge 6 par 6 avec 8 s de délai → « vignette de profil PawMap non chargée » sur iPhone
 * (3 comptes en 24 h, délai dépassé) alors qu'aucune photo n'était morte. Les deux routes de la carte renvoient
 * désormais une vignette 240×240 (centrée sur le visage, format et qualité automatiques : quelques Ko). L'adresse
 * change, l'app la retélécharge une fois puis la garde sur le disque. Seule la carte est touchée : le profil, le
 * chat et les candidatures gardent la photo d'origine. Coupe-circuit sans republier : AVATAR_THUMB_0912=off.
 */
const thumbOn0912 = () => String(process.env.AVATAR_THUMB_0912 || '').trim().toLowerCase() !== 'off';
const CLOUD_UPLOAD_0912 = /^(https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/)(.+)$/i;
const THUMB_0912 = 'c_fill,g_face,w_240,h_240,q_auto,f_auto';
function mapThumb0912(url) {
  if (!thumbOn0912() || typeof url !== 'string') return url;
  const m = CLOUD_UPLOAD_0912.exec(url);
  if (!m) return url;
  const parts = m[2].split('/');
  // Transformations Cloudinary en tête (« c_limit,w_1600,… ») : remplacées ; la version (v123) et le nom restent.
  while (parts.length > 1 && /^[a-z]{1,3}_[^/]*$/i.test(parts[0]) && !/^v\d+$/.test(parts[0])) parts.shift();
  if (parts[0] === THUMB_0912) return url;
  return m[1] + THUMB_0912 + '/' + parts.join('/');
}
function blankDeadAvatars(members) {
  if (!Array.isArray(members)) return members;
  const blank = enabled() && dead.size > 0;
  const thumb = thumbOn0912();
  if (!blank && !thumb) return members;
  return members.map((m) => {
    if (!m || typeof m.avatar !== 'string' || !m.avatar) return m;
    if (blank && isDead(m.avatar)) return { ...m, avatar: '' };
    const small = thumb ? mapThumb0912(m.avatar) : m.avatar;
    return small === m.avatar ? m : { ...m, avatar: small };
  });
}
function blankDeadInPayload(payload) {
  if (!payload || !Array.isArray(payload.members)) return payload;
  if (!(enabled() && dead.size > 0) && !thumbOn0912()) return payload;
  return { ...payload, members: blankDeadAvatars(payload.members) };
}

async function headStatus(url, fetchImpl) {
  const f = fetchImpl || globalThis.fetch;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await f(url, { method: 'HEAD', redirect: 'manual', signal: ctl.signal, headers: { 'User-Agent': 'HoPetSit-avatar-check' } });
    return r.status;
  } catch (_) { return 0; } finally { clearTimeout(timer); }
}

/**
 * @param {{limit?:number|string, mode?:'recent'|'sample', role?:string}} q
 *   mode 'sample' (défaut) : profils tirés au hasard ; 'recent' : les derniers modifiés.
 */
async function scan(q = {}, deps = {}) {
  if (running) return { running: true, error: 'A check is already running.', code: 'SCAN_RUNNING' };
  running = true;
  const started = Date.now();
  try {
    const limit = Math.min(MAX_SCAN, Math.max(1, parseInt(q.limit, 10) || DEFAULT_SCAN));
    const mode = q.mode === 'recent' ? 'recent' : 'sample';
    const MODELS = { owner: require('../models/Owner'), sitter: require('../models/Sitter'), walker: require('../models/Walker') };
    const roles = MODELS[q.role] ? [q.role] : ['owner', 'sitter', 'walker'];
    const per = Math.ceil(limit / roles.length);
    const match = { 'avatar.url': { $exists: true, $nin: ['', null] } };
    const rows = [];
    for (const role of roles) {
      const M = MODELS[role];
      // eslint-disable-next-line no-await-in-loop
      const docs = mode === 'recent'
        ? await M.find(match).select('name avatar updatedAt').sort({ updatedAt: -1 }).limit(per).lean()
        : await M.aggregate([{ $match: match }, { $sample: { size: per } }, { $project: { name: 1, avatar: 1, updatedAt: 1 } }]);
      for (const d of docs) rows.push({ role, id: String(d._id), name: d.name || '', url: urlOf(d.avatar), updatedAt: d.updatedAt || null });
    }
    const list = rows.slice(0, limit);
    // Une même adresse partagée par les 3 profils d'une personne n'est interrogée qu'une fois.
    const urls = [...new Set(list.map((r) => r.url).filter(checkable))];
    const status = new Map();
    let i = 0;
    const worker = async () => {
      while (i < urls.length) {
        const u = urls[i]; i += 1;
        // eslint-disable-next-line no-await-in-loop
        status.set(u, await headStatus(u, deps.fetch));
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, urls.length) }, worker));
    const now = Date.now();
    const out = { dead: [], unknown: [] };
    let alive = 0; let skipped = 0;
    for (const r of list) {
      if (!status.has(r.url)) { skipped += 1; continue; }
      const st = status.get(r.url);
      if (st === 404 || st === 410) {
        dead.set(r.url, { at: now, status: st });
        out.dead.push({ role: r.role, id: r.id, name: r.name, url: r.url, status: st, updatedAt: r.updatedAt });
      } else if (st >= 200 && st < 400) {
        alive += 1;
        dead.delete(r.url); // revenue (ou remplacée au même nom) : elle ressort
      } else {
        out.unknown.push({ role: r.role, id: r.id, status: st });
      }
    }
    if (dead.size > MAX_DEAD) {
      const keep = [...dead.entries()].sort((a, b) => b[1].at - a[1].at).slice(0, MAX_DEAD);
      dead.clear();
      for (const [k, v] of keep) dead.set(k, v);
    }
    lastScan = { at: new Date(now), checked: list.length - skipped, dead: out.dead.length };
    return {
      enabled: enabled(),
      mode,
      checked: list.length - skipped,
      addresses: urls.length,
      alive,
      deadCount: out.dead.length,
      unknownCount: out.unknown.length,
      skipped, // adresses que le serveur n'interroge pas (pas en https, hôte non public)
      tookMs: Date.now() - started,
      hiddenOnMap: dead.size, // adresses mortes connues de ce serveur (masquées sur la carte)
      dead: out.dead,
      unknown: out.unknown.slice(0, 50),
    };
  } catch (e) {
    logger.warn(`[deadAvatars657] ${e && e.message ? e.message : e}`);
    throw e;
  } finally {
    running = false;
  }
}

const state = () => ({ enabled: enabled(), hiddenOnMap: dead.size, lastScan });
const reset = () => { dead.clear(); lastScan = null; running = false; }; // tests
const markDead = (url, status = 404, at = Date.now()) => dead.set(url, { at, status }); // tests

/**
 * 09/12/2026 (BOB, Daniel : « il y a 3 nouvelles erreurs ») — la mémoire des photos mortes repartait de zéro à chaque
 * redémarrage du serveur (3 publications le 09/12) : l'app retéléchargeait les 3 photos 404 et notait
 * « vignette de profil PawMap non chargée » (5 comptes Android en 24 h). Lecture automatique 2 min après le
 * démarrage, puis toutes les 12 h (la mémoire dure 24 h). Lecture seule, aucune écriture en base.
 * Coupe-circuit : DEAD_AVATARS_657=off (tout le lot) ou DEAD_AVATARS_AUTO_0912=off (cette lecture automatique seule).
 */
const AUTO_FIRST_MS_0912 = 2 * 60 * 1000;
const AUTO_EVERY_MS_0912 = 12 * 3600 * 1000;
function startAutoScan0912() {
  if (!enabled() || String(process.env.DEAD_AVATARS_AUTO_0912 || '').trim().toLowerCase() === 'off') return false;
  const run = () => scan({ mode: 'sample', limit: MAX_SCAN })
    .then((r) => logger.info(`[deadAvatars 0912] lecture auto : ${r && r.deadCount != null ? r.deadCount : '?'} photo(s) morte(s) masquée(s)`))
    .catch((e) => logger.warn(`[deadAvatars 0912] lecture auto : ${e && e.message}`));
  const t1 = setTimeout(run, AUTO_FIRST_MS_0912);
  const t2 = setInterval(run, AUTO_EVERY_MS_0912);
  if (t1.unref) t1.unref();
  if (t2.unref) t2.unref();
  return true;
}

module.exports = { mapThumb0912, enabled, scan, isDead, blankDeadAvatars, blankDeadInPayload, checkable, state, reset, markDead, startAutoScan0912, MAX_SCAN, PARALLEL, DEAD_TTL_MS };
