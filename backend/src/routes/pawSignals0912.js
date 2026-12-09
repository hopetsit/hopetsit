/**
 * 09/12/2026 (PAM, lot G — cahier Opetit §4) — DEUX SIGNAUX DE LA PAWMAP.
 *
 *   GET /api/v1/pawsignals0912/new-requests?hours=48           (gardien / promeneur)
 *     → les annonces dont le serveur a PRÉVENU cette personne (registre des alertes
 *       « nouvelle annonce » RequestAlert612, rempli par notifyNearbyProviders : même
 *       rayon, même ville, mêmes services, mêmes exclusions que la notification).
 *       On ne recalcule aucune règle ici : si l'alerte n'a pas été envoyée, l'annonce
 *       n'est pas « nouvelle près de toi ». Restent seulement les annonces encore
 *       proposées (pas fermée, pas masquée, pas réservée, date de début non passée —
 *       règle de /posts/requests/nearby) et du service du rôle actif.
 *       Position : le point FLOUTÉ (~1 km) que la PawMap affiche déjà
 *       (postPrivacy655.shownPointOf), jamais l'exact.
 *     ← { hours, requests: [{ postId, alertedAt, type, serviceTypes, city, lat, lng }] }
 *
 *   GET /api/v1/pawsignals0912/posts/:id/candidates             (propriétaire de l'annonce)
 *     → les candidats de MON annonce (gardiens / promeneurs), position APPROXIMATIVE
 *       seulement : même règle de position et même floutage que la couche monde
 *       (/friends/members/world : pickPersonPosition + blurTowardAnchor, grille ~1 km).
 *       Candidature refusée, archivée, retirée (supprimée) ou d'un compte disparu : absente.
 *       Candidat masqué de la carte (« masqué » / « amis seulement », compte caché) :
 *       présent dans la liste, SANS position (location: null).
 *       Réservé au propriétaire de l'annonce (n'importe lequel de ses 3 profils) : sinon 404
 *       (la route ne dit jamais si l'annonce existe ni à qui elle est).
 *     ← { postId, approxKm, candidates: [{ applicationId, role, providerId, name, avatar,
 *         status: 'pending'|'accepted', location: { lat, lng } | null, approx: true }] }
 */
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();
const isId = (s) => /^[a-f0-9]{24}$/i.test(String(s || ''));
const HOURS_DEFAULT = 48;
const HOURS_MAX = 7 * 24;
const LIMIT = 50;

const avatarUrl = (a) => (a && (typeof a === 'object' ? a.url : a)) || '';

async function myIds(user) {
  const ids = new Set([String(user.id)]);
  try {
    const { identityGroup } = require('../utils/identityGroup');
    const g = await identityGroup(user.id);
    for (const x of (g && g.ids) || []) ids.add(String(x));
  } catch (_) { /* repli : l'id seul */ }
  return ids;
}

/** Le service de l'annonce correspond-il au rôle actif ? (règle de /posts/requests/nearby) */
function serviceFitsRole(serviceTypes, role) {
  const list = Array.isArray(serviceTypes) ? serviceTypes.map(String) : [];
  if (role === 'walker') return list.includes('dog_walking');
  if (role === 'sitter') return !list.includes('dog_walking') || list.some((s) => s !== 'dog_walking');
  return false;
}

router.get('/new-requests', requireAuth, async (req, res) => {
  try {
    const role = String((req.user && req.user.role) || '');
    if (role !== 'sitter' && role !== 'walker') return res.json({ hours: 0, requests: [] });
    let hours = Number(req.query.hours);
    if (!Number.isFinite(hours) || hours <= 0) hours = HOURS_DEFAULT;
    hours = Math.min(HOURS_MAX, Math.max(1, Math.round(hours)));
    const since = new Date(Date.now() - hours * 3600000);
    const ids = [...(await myIds(req.user))].filter(isId).map((x) => new mongoose.Types.ObjectId(x));
    const RequestAlert612 = require('../models/RequestAlert612');
    const alerts = await RequestAlert612.find({ recipientId: { $in: ids }, createdAt: { $gte: since } })
      .select('postId type createdAt')
      .sort({ createdAt: -1 })
      .limit(LIMIT * 2)
      .lean();
    if (!alerts.length) return res.json({ hours, requests: [] });
    const Post = require('../models/Post');
    const filter = {
      _id: { $in: [...new Set(alerts.map((a) => String(a.postId)))] },
      postType: 'request',
      hidden: { $ne: true },
      status: { $ne: 'closed' },
      'reservedBy.bookingId': { $in: [null] },
    };
    const open1111 = require('../utils/openRequest1111');
    if (open1111.enabled()) filter.$or = open1111.dateOpenOr(new Date());
    const posts = await Post.find(filter).select('_id ownerId serviceTypes location').lean();
    const byId = new Map(posts.map((p) => [String(p._id), p]));
    const { shownPointOf } = require('../utils/postPrivacy655');
    const mine = await myIds(req.user);
    const seen = new Set();
    const out = [];
    for (const a of alerts) {
      const pid = String(a.postId);
      if (seen.has(pid)) continue;
      seen.add(pid);
      const p = byId.get(pid);
      if (!p) continue;
      if (mine.has(String(p.ownerId))) continue; // jamais ma propre annonce
      if (!serviceFitsRole(p.serviceTypes, role)) continue;
      const pt = shownPointOf(p.location, pid);
      out.push({
        postId: pid,
        alertedAt: a.createdAt ? new Date(a.createdAt).toISOString() : null,
        type: a.type || 'new_request_nearby',
        serviceTypes: Array.isArray(p.serviceTypes) ? p.serviceTypes : [],
        city: (p.location && p.location.city) || '',
        lat: pt ? pt.lat : null,
        lng: pt ? pt.lng : null,
      });
      if (out.length >= LIMIT) break;
    }
    return res.json({ hours, requests: out });
  } catch (e) {
    logger.error(`[pawsignals0912/new-requests] ${e && e.message ? e.message : e}`);
    return res.status(500).json({ error: 'Unable to load new requests.' });
  }
});

router.get('/posts/:id/candidates', requireAuth, async (req, res) => {
  try {
    const postId = String(req.params.id || '');
    if (!isId(postId)) return res.status(404).json({ error: 'Not found.' });
    const Post = require('../models/Post');
    const post = await Post.findById(postId).select('_id ownerId status hidden').lean();
    const mine = await myIds(req.user);
    if (!post || !mine.has(String(post.ownerId))) return res.status(404).json({ error: 'Not found.' });

    const Application = require('../models/Application');
    const found = await Application.find({ postId: post._id, status: { $in: ['pending', 'accepted'] } })
      .select('_id sitterId walkerId ownerId postId status archivedAt createdAt')
      .sort({ createdAt: -1 })
      .lean();
    const { filterVisibleApplications } = require('../utils/applicationsVisible3110');
    const visible = await filterVisibleApplications(found);
    if (!visible.length) return res.json({ postId, approxKm: 1, candidates: [] });

    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');
    const sel = 'name firstName lastName avatar profilePicture email location +homeLocation city updatedAt createdAt '
      + 'preferences.hideFromMap preferences.mapVisibility hiddenFromPublic isStaff';
    const sitterIds = visible.filter((a) => a.sitterId).map((a) => a.sitterId);
    const walkerIds = visible.filter((a) => a.walkerId).map((a) => a.walkerId);
    const [sitters, walkers] = await Promise.all([
      sitterIds.length ? Sitter.find({ _id: { $in: sitterIds } }).select(sel).lean() : [],
      walkerIds.length ? Walker.find({ _id: { $in: walkerIds } }).select(sel).lean() : [],
    ]);
    const docs = new Map([...sitters, ...walkers].map((d) => [String(d._id), d]));

    const geo = require('../utils/geocodeCity');
    try { await geo.ensureAnchorsLoaded(); } catch (_) { /* sans ancres : grille seule */ }
    const anchorOf = (city) => {
      const v = city ? geo.peekCity(city) : null;
      return v && Number.isFinite(v.lat) ? v : null;
    };
    const { pickPersonPosition } = require('../utils/personMapPosition');
    const { blurTowardAnchor, WORLD_APPROX_KM } = require('../utils/coarseLocation');
    const mapVisibility = require('../utils/mapVisibility');
    const { publicNameFields } = require('../utils/publicName2809');

    const seen = new Set();
    const candidates = [];
    for (const a of visible) {
      const role = a.sitterId ? 'sitter' : 'walker';
      const pid = String(a.sitterId || a.walkerId);
      const d = docs.get(pid);
      if (!d) continue; // compte disparu : inéligible
      const key = `${role}:${pid}`;
      if (seen.has(key)) continue; // une personne = un repère par rôle
      seen.add(key);
      let location = null;
      const hidden = d.hiddenFromPublic === true || mapVisibility.mapVisibilityOf(d) !== 'all';
      if (!hidden) {
        const pos = pickPersonPosition([{ d, role }], { now: new Date(), cityAnchor: anchorOf });
        if (pos) {
          const [lng, lat] = pos.coordinates.map(Number);
          if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
            const [bLng, bLat] = blurTowardAnchor(lat, lng, pid, pos.city ? anchorOf(pos.city) : null);
            location = { lat: bLat, lng: bLng };
          }
        }
      }
      candidates.push({
        applicationId: String(a._id),
        role,
        providerId: pid,
        name: publicNameFields(d).name,
        avatar: avatarUrl(d.avatar) || avatarUrl(d.profilePicture),
        status: a.status === 'accepted' ? 'accepted' : 'pending',
        location,
        approx: true,
      });
    }
    return res.json({ postId, approxKm: WORLD_APPROX_KM, candidates });
  } catch (e) {
    logger.error(`[pawsignals0912/candidates] ${e && e.message ? e.message : e}`);
    return res.status(500).json({ error: 'Unable to load candidates.' });
  }
});

router.serviceFitsRole0912 = serviceFitsRole;
module.exports = router;
