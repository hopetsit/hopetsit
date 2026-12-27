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
 *     663 (PAM, 12/12/2026 — essai de Daniel sur deux téléphones : « sur la PawMap j'avais aucun signal
 *     d'annonce ») — avec `?open=1` (app ≥ 663), la liste ne dépend plus du SEUL registre des alertes :
 *     on y ajoute les demandes OUVERTES publiées dans la fenêtre (`hours`), du service du rôle actif, à
 *     portée de la personne (rayon = limite de candidature APPLY_MAX_KM, 250 km par défaut, mesuré depuis
 *     `lat`/`lng` du téléphone s'ils sont fournis, sinon depuis sa position de profil) ET auxquelles elle
 *     peut postuler (même test que la liste /posts/requests/nearby et que le refus TOO_FAR). Cause du
 *     défaut : un compte jamais prévenu (staff écarté des alertes, notifications coupées, alerte limitée à
 *     100 km) n'avait AUCUN signal alors que la demande était à 4,5 km. Ces lignes portent
 *     `type: 'open_request_nearby'`, `alerted: false` et `alertedAt` = date de publication.
 *     Sans `open=1` (apps ≤ 662) : comportement du 09/12 inchangé. Coupe-circuit : PAWSIGNALS_OPEN_663=off.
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

// ── 663 — demandes ouvertes à portée, même sans alerte envoyée ─────────────────────────────────────────
const OPEN_SCAN_663 = 400;
const openEnabled663 = () => String(process.env.PAWSIGNALS_OPEN_663 || '').trim().toLowerCase() !== 'off';
const numOrNull663 = (v) => {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
/** Point { lat, lng } valide lu dans la requête (position du téléphone), sinon null. */
function queryPoint663(q) {
  const lat = numOrNull663(q && q.lat); const lng = numOrNull663(q && q.lng);
  if (lat === null || lng === null) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat, lng };
}
/**
 * Rayon du signal : la limite de candidature (250 km par défaut) ; refus coupé (0) → 250 km.
 * Réglage sans redéploiement : PAWSIGNALS_RADIUS_KM_663 (ex. 100) le resserre, jamais au-delà de la limite de
 * candidature (on ne signale pas une demande qu'on refuserait).
 */
function signalRadiusKm663() {
  const lim = require('../utils/applicationDistance1610').maxKm();
  const base = lim > 0 ? lim : 250;
  const raw = Number(process.env.PAWSIGNALS_RADIUS_KM_663);
  return Number.isFinite(raw) && raw > 0 ? Math.min(raw, base) : base;
}
/**
 * Demandes ouvertes publiées depuis `since`, du service du rôle, à portée et auxquelles on peut postuler.
 * Mêmes règles que GET /posts/requests/nearby (service, lieu accepté par le gardien, réservée, fermée, date,
 * propriétaire existant, point AFFICHÉ flouté, limite de candidature) : ce qui est signalé est sur la carte.
 * @returns {Promise<Array<{post, km}>>}
 */
async function openRequestsNear663({ user, role, since, point }) {
  const Post = require('../models/Post');
  const Sitter = require('../models/Sitter');
  const Walker = require('../models/Walker');
  const dist = require('../utils/applicationDistance1610');
  const { haversineKm } = require('../utils/searchRadius');
  const { shownPointOf } = require('../utils/postPrivacy655');
  const PM = role === 'walker' ? Walker : Sitter;
  const me = await PM.findById(user.id).select('location canServiceAtOwner canServiceAtSitter').lean();
  const home = me ? dist.profileCoords(me) : null;
  const center = point || home;
  if (!center) return []; // ni téléphone ni profil : on ne devine pas une zone
  const filter = {
    postType: 'request',
    hidden: { $ne: true },
    status: { $ne: 'closed' },
    'reservedBy.bookingId': { $in: [null] },
    createdAt: { $gte: since },
    ...require('../services/stillLooking2712').feedFilter(), // 2712 — jamais une demande retirée des listes pour silence du propriétaire (services/stillLooking2712)
  };
  const open1111 = require('../utils/openRequest1111');
  if (open1111.enabled()) filter.$or = open1111.dateOpenOr(new Date());
  if (role === 'walker') {
    filter.serviceTypes = 'dog_walking';
  } else {
    filter.serviceTypes = { $nin: ['dog_walking'] };
    const allowed = [];
    if (me && me.canServiceAtOwner) allowed.push('at_owner');
    if (me && me.canServiceAtSitter) allowed.push('at_sitter');
    if (allowed.length > 0) filter.serviceLocation = { $in: [...allowed, 'both'] };
  }
  const posts = await Post.find(filter)
    .select('_id ownerId serviceTypes serviceLocation location createdAt')
    .sort({ createdAt: -1 })
    .limit(OPEN_SCAN_663)
    .populate({ path: 'ownerId', select: '_id' })
    .lean();
  const radius = signalRadiusKm663();
  const out = [];
  for (const p of posts) {
    if (require('../utils/robot1912').isRobotId(p.ownerId) && !require('../utils/robot1912').isRobotId(user.id)) continue; // téléphone de test
    if (!p.ownerId) continue; // propriétaire disparu : jamais proposée (règle de la liste)
    const pt = shownPointOf(p.location, String(p._id));
    if (!pt) continue; // sans point : pas de bulle sur la carte, donc pas de signal
    const km = haversineKm(center.lat, center.lng, pt.lat, pt.lng);
    if (!(km <= radius + dist.SHOWN_MARGIN_KM)) continue;
    if (home) {
      // eslint-disable-next-line no-await-in-loop
      const check = await dist.checkApplicantDistance({ post: p, provider: me }).catch(() => ({ ok: true }));
      if (!check.ok) continue; // jamais un signal pour une demande qu'on refuserait
    }
    out.push({ post: p, km });
  }
  return out;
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
    // 663 — demandes ouvertes à portée, même sans alerte envoyée (app ≥ 663 : `open=1`).
    const wantOpen = String(req.query.open || '') === '1' && openEnabled663();
    let openNear = [];
    if (wantOpen) {
      try {
        openNear = await openRequestsNear663({ user: req.user, role, since, point: queryPoint663(req.query) });
      } catch (e) {
        logger.warn(`[pawsignals0912/new-requests] demandes ouvertes non lues : ${e && e.message ? e.message : e}`);
        openNear = [];
      }
    }
    if (!alerts.length && !openNear.length) return res.json({ hours, requests: [] });
    const Post = require('../models/Post');
    const filter = {
      _id: { $in: [...new Set(alerts.map((a) => String(a.postId)))] },
      postType: 'request',
      hidden: { $ne: true },
      status: { $ne: 'closed' },
      'reservedBy.bookingId': { $in: [null] },
      ...require('../services/stillLooking2712').feedFilter(), // 2712 — jamais une demande retirée des listes pour silence du propriétaire (services/stillLooking2712)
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
        ...(wantOpen ? { alerted: true } : {}),
      });
      if (out.length >= LIMIT) break;
    }
    // 663 — puis les demandes ouvertes à portée dont la personne n'a pas été prévenue (les plus récentes d'abord).
    for (const { post: p, km: dKm } of openNear) {
      if (out.length >= LIMIT) break;
      const pid = String(p._id);
      if (seen.has(pid)) continue;
      seen.add(pid);
      const ownerId = String(p.ownerId && p.ownerId._id ? p.ownerId._id : p.ownerId);
      if (mine.has(ownerId)) continue; // jamais ma propre annonce
      const pt = shownPointOf(p.location, pid);
      out.push({
        postId: pid,
        alertedAt: p.createdAt ? new Date(p.createdAt).toISOString() : null,
        type: 'open_request_nearby',
        serviceTypes: Array.isArray(p.serviceTypes) ? p.serviceTypes : [],
        city: (p.location && p.location.city) || '',
        lat: pt ? pt.lat : null,
        lng: pt ? pt.lng : null,
        alerted: false,
        km: Math.round(dKm * 10) / 10, // vers le point AFFICHÉ (flouté), comme la liste
      });
    }
    if (wantOpen) {
      out.sort((a, b) => new Date(b.alertedAt || 0).getTime() - new Date(a.alertedAt || 0).getTime());
      return res.json({ hours, requests: out, open: true, radiusKm: signalRadiusKm663() });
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
    const visible = require('../utils/robot1912').hidePendingApplications(await filterVisibleApplications(found), req.user.id);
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
router.openRequestsNear663 = openRequestsNear663;
router.queryPoint663 = queryPoint663;
module.exports = router;
