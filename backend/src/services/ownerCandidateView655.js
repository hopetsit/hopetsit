/**
 * 655 (05/12/2026) — P2 vie privée : ce que le PROPRIÉTAIRE reçoit de chaque candidat
 * (GET /applications/my, réponse d'un refus POST /applications/:id/respond).
 *
 * Avant : l'objet `sitter` / `walker` était la sortie brute de sanitizeUser — position
 * EXACTE du candidat (lat / lng / coordinates) et champs internes (billingMandate*,
 * kycFreeRetries, hiddenFromPublic, isStaff, lastSeenAt, status, preferences…).
 *
 * Maintenant :
 *  - position FLOUTÉE avec la même fonction et les mêmes valeurs que la fiche publique
 *    du candidat (coarsenLocation, graine = id du prestataire) ;
 *  - LISTE BLANCHE des champs : uniquement ceux qu'un client lit sur une carte de candidat
 *    (app : ApplicationSitter.fromJson ; site : ApplicationProvider + PostCandidates1610 /
 *    OwnerCandidatesPay3110 / dashboard / cand3110), plus ceux de la fiche publique utiles
 *    au même écran (tarifs, rang, badge Top, vidéo de présentation) ;
 *  - `distanceKm655` : distance calculée par le serveur entre la demande et le point AFFICHÉ
 *    (flouté) du candidat, arrondie au km, au moins 1 ; null si l'un des deux points manque.
 *    ZOE 05/12 : calculée sur le domicile exact, elle le livrait au mètre — le propriétaire
 *    peut déplacer sa demande (PATCH /posts/:id) autant qu'il veut et chercher où la valeur
 *    passe de 1 à 2 km (bascule d'arrondi à 1,5 km) : domicile retrouvé à 0 m en ~45 requêtes
 *    (tests/zoe655ViePrivee.test.js, A3). Sur le point flouté, elle ne dit rien de plus que
 *    la fiche publique.
 *
 * La vue du prestataire sur SES propres candidatures ne passe pas par ici (il est lui-même
 * le candidat : rien ne change pour lui).
 */
const { coarsenLocation } = require('../utils/coarseLocation');
const { displayLocationOf } = require('../utils/personMapPosition');

// Champs gardés (s'ils existent) — tout le reste est retiré.
const CANDIDATE_KEYS_655 = [
  'id', 'role', 'name', 'firstName', 'avatar', 'city', 'bio', 'skills', 'service', 'language',
  'rating', 'reviewsCount', 'reviewCount', 'totalReviews', 'feedback',
  'averageRating', 'completedServicesCount', 'completedWalksCount',
  'identityVerified', 'verified', 'hasVehicle', 'isBoosted', 'boostTier',
  'isTopSitter', 'isTopWalker', 'rank', 'publicSlug',
  'rate', 'hourlyRate', 'dailyRate', 'weeklyRate', 'monthlyRate', 'visitRate', 'visitDurationMinutes',
  'walkRates', 'defaultRateType', 'defaultWalkDurationMinutes', 'extraPetRate', 'servicePricing',
  'currency', 'hourlyRateCurrency', 'responseTimeMinutes', 'acceptedPetTypes', 'maxPetsPerWalk',
  'presentationVideo655', 'createdAt', 'updatedAt',
];

function _plain(doc) {
  if (!doc || typeof doc !== 'object') return null;
  return typeof doc.toObject === 'function' ? doc.toObject() : doc;
}

/** Point exact { lat, lng } d'un bloc location ({ coordinates:[lng,lat] } ou { lat, lng }). */
function pointOf(loc) {
  if (!loc || typeof loc !== 'object') return null;
  const c = loc.coordinates;
  let lat = null;
  let lng = null;
  if (Array.isArray(c) && c.length >= 2) { lng = Number(c[0]); lat = Number(c[1]); }
  if (!(Number.isFinite(lat) && Number.isFinite(lng)) && loc.lat != null && loc.lng != null) {
    lat = Number(loc.lat); lng = Number(loc.lng);
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/** Distance demande ↔ point donné (le point AFFICHÉ du candidat), km entier ≥ 1 ; null si inconnue. */
function distanceKm655(postLoc, providerLoc) {
  const a = pointOf(postLoc);
  const b = pointOf(providerLoc);
  if (!a || !b) return null;
  const { haversineKm } = require('../utils/searchRadius');
  return Math.max(1, Math.round(haversineKm(a.lat, a.lng, b.lat, b.lng)));
}

/**
 * Carte de candidat vue par le propriétaire.
 * @param {object} rawProvider document peuplé (sitterId / walkerId), position exacte
 * @param {object} sanitized   sortie de sanitizeApplication (application.sitter / .walker)
 * @param {object|null} postLoc bloc `location` exact de la demande
 */
function ownerCandidateCard(rawProvider, sanitized, postLoc, opts = {}) {
  if (!sanitized || typeof sanitized !== 'object') return sanitized;
  // 06/12 (Daniel, ZOE, PAM) — `opts.positionDoc` : le même prestataire relu avec sa position de PROFIL
  // (+homeLocation, absente du document peuplé) → exactement le point de sa fiche publique ; `opts.post` :
  // la demande ({ _id, location }) → distance PUBLIC ↔ PUBLIC, la même que voit le prestataire.
  const base = _plain(rawProvider) || {};
  const pos = _plain(opts.positionDoc);
  const raw = pos ? { ...base, location: pos.location, homeLocation: pos.homeLocation } : base;
  const id = String(raw._id || sanitized.id || '');
  const card = {};
  for (const k of CANDIDATE_KEYS_655) {
    if (sanitized[k] !== undefined) card[k] = sanitized[k];
  }
  // Ville lisible même quand la position manque (le site lit `city` ou `location.city`).
  const exact = displayLocationOf(raw) || raw.location || sanitized.location || null;
  const city = (sanitized.location && sanitized.location.city) || (exact && exact.city) || sanitized.city || '';
  const blurred = exact ? coarsenLocation(exact, id, false) : null;
  if (blurred && blurred.approxKm) {
    card.location = {
      city,
      lat: blurred.lat,
      lng: blurred.lng,
      coordinates: blurred.coordinates,
      approxKm: blurred.approxKm,
      ...(blurred.locationType ? { locationType: blurred.locationType } : {}),
    };
  } else {
    // aucun point connu : forme stable, sans coordonnée
    card.location = { city, lat: null, lng: null, coordinates: [] };
  }
  // ZOE 05/12 — jamais sur le domicile exact (voir l'en-tête) : sur le point affiché.
  // 06/12 — et côté demande aussi sur le point PUBLIC (utils/pairDistance655) : la valeur est celle que reçoit le
  // prestataire pour la même demande. Sans `opts.post` (appel ancien), règle du 05/12 inchangée.
  card.distanceKm655 = opts.post
    ? require('../utils/pairDistance655').pairDistanceKm655(opts.post, { ...raw, _id: raw._id || id })
    : distanceKm655(postLoc, card.location && card.location.coordinates && card.location.coordinates.length >= 2
      ? { coordinates: card.location.coordinates } : null);
  return card;
}

/**
 * Applique la vue propriétaire à une liste déjà sérialisée.
 * @param {object[]} out  candidatures sérialisées (sanitizeApplication + annotations)
 * @param {object[]} raws documents Application peuplés (mêmes candidatures)
 */
async function applyOwnerView(out, raws) {
  if (!Array.isArray(out) || !out.length) return out;
  const rawById = new Map();
  for (const r of raws || []) if (r && r._id) rawById.set(String(r._id), r);
  const postIds = [...new Set((raws || [])
    .map((r) => (r && r.postId ? String(r.postId._id || r.postId) : ''))
    .filter((x) => /^[a-f0-9]{24}$/i.test(x)))];
  const postLocById = new Map();
  const postById = new Map();
  if (postIds.length) {
    try {
      const Post = require('../models/Post');
      const posts = await Post.find({ _id: { $in: postIds } }).select('location').lean();
      for (const p of posts) { postLocById.set(String(p._id), p.location || null); postById.set(String(p._id), p); }
    } catch (_) { /* sans distance */ }
  }
  // 06/12 — positions de PROFIL des candidats (une lecture par modèle) : point de la fiche publique.
  let positions = new Map();
  try {
    const refs = [];
    for (const r of raws || []) {
      if (r && r.sitterId) refs.push({ role: 'sitter', id: r.sitterId });
      if (r && r.walkerId) refs.push({ role: 'walker', id: r.walkerId });
    }
    positions = await require('../utils/pairDistance655').providerDocsFor(refs);
  } catch (_) { positions = new Map(); }
  const idOf = (v) => (v && typeof v === 'object' ? String(v._id || v.id || '') : String(v || ''));
  return out.map((a) => {
    if (!a || typeof a !== 'object') return a;
    const raw = rawById.get(String(a.id || a._id || '')) || null;
    const postLoc = a.postId ? postLocById.get(String(a.postId)) || null : null;
    const post = a.postId ? postById.get(String(a.postId)) || null : null;
    const next = { ...a };
    if (next.sitter) {
      next.sitter = ownerCandidateCard(raw && raw.sitterId, next.sitter, postLoc, {
        post, positionDoc: positions.get(`sitter:${idOf(raw && raw.sitterId)}`) || null,
      });
    }
    if (next.walker) {
      next.walker = ownerCandidateCard(raw && raw.walkerId, next.walker, postLoc, {
        post, positionDoc: positions.get(`walker:${idOf(raw && raw.walkerId)}`) || null,
      });
    }
    return next;
  });
}

module.exports = { CANDIDATE_KEYS_655, ownerCandidateCard, applyOwnerView, distanceKm655, pointOf };
