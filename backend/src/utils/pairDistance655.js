'use strict';
/**
 * 655 (06/12/2026, ordre de Daniel « corrige tout de suite », relevé par ZOE et PAM) — UNE distance pour un couple
 * demande / prestataire. Avant, pour le même couple, le propriétaire lisait « ~8 km » (demande EXACTE → point flouté
 * du candidat) et la gardienne « 7 km » (calculé par l'app depuis d'autres points).
 *
 * Règle unique : distance entre le point PUBLIC de la demande (flouté, celui que reçoit un tiers :
 * postPrivacy655.shownPointOf, graine = id de la demande) et le point PUBLIC du prestataire (flouté, celui de sa
 * fiche : position de PROFIL hors direct actif — personMapPosition.displayLocationOf — passée dans coarsenLocation,
 * graine = id du prestataire). Arrondie au km, au moins 1 ; null si l'un des deux points manque.
 *
 * Vie privée : elle ne dit rien de plus que les deux fiches publiques. Les deux points d'entrée sont des points
 * floutés sur une grille de ~1 km (ils ne bougent pas tant que la position réelle reste dans la même case) : en
 * déplaçant sa demande ou sa position de profil, on ne retrouve que ces points publics, jamais le domicile.
 *
 * Le filtre « on peut postuler » (APPLY_MAX_KM) et le refus TOO_FAR ne passent pas par ici : ils jugent
 * (utils/applicationDistance1610.checkApplicantDistance) sur le point AFFICHÉ de la demande (flouté, plus une marge
 * de 0,99 km) et la position de PROFIL exacte du prestataire, au dixième de km. Ils peuvent donc différer de cette
 * distance publique de 1 à 2 km près d'une limite.
 */
const mongoose = require('mongoose');
const { coarsenLocation } = require('./coarseLocation');
const { displayLocationOf } = require('./personMapPosition');
const { shownPointOf } = require('./postPrivacy655');
const { haversineKm } = require('./searchRadius');

/** Champs d'un prestataire nécessaires à son point public (position de profil comprise). */
const PROVIDER_POSITION_FIELDS = 'location +homeLocation city updatedAt createdAt';

const isOid = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v) && mongoose.Types.ObjectId.isValid(v);
const idOf = (v) => (v && typeof v === 'object' ? String(v._id || v.id || '') : String(v || ''));
const plain = (d) => (d && typeof d.toObject === 'function' ? d.toObject() : d);

/** Point public { lat, lng } d'une demande (document ou { _id, location }), ou null. */
function postPublicPoint(post) {
  if (!post || typeof post !== 'object') return null;
  return shownPointOf(post.location, idOf(post)) || null;
}

/** Bloc location public d'un prestataire (comme sa fiche), ou null. */
function providerPublicLocation(provider) {
  const doc = plain(provider);
  if (!doc || typeof doc !== 'object') return null;
  const src = displayLocationOf(doc) || doc.location || null;
  if (!src || typeof src !== 'object') return null;
  const out = coarsenLocation(src, idOf(doc), false);
  return out && out.approxKm && Array.isArray(out.coordinates) ? out : null;
}

/** Point public { lat, lng } d'un prestataire, ou null. */
function providerPublicPoint(provider) {
  const loc = providerPublicLocation(provider);
  if (!loc) return null;
  const lng = Number(loc.coordinates[0]);
  const lat = Number(loc.coordinates[1]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

/** Distance publique demande ↔ prestataire, km entier ≥ 1, ou null. */
function pairDistanceKm655(post, provider) {
  const a = postPublicPoint(post);
  const b = providerPublicPoint(provider);
  if (!a || !b) return null;
  return Math.max(1, Math.round(haversineKm(a.lat, a.lng, b.lat, b.lng)));
}

const modelFor = (role) => (role === 'walker' ? require('../models/Walker') : require('../models/Sitter'));

/**
 * Prestataires (position seulement) en UNE lecture par modèle.
 * @param {Array<{role:string, id:string}>} refs
 * @returns {Promise<Map<string, object>>} clé `${role}:${id}`
 */
async function providerDocsFor(refs) {
  const out = new Map();
  for (const role of ['sitter', 'walker']) {
    const ids = [...new Set((refs || []).filter((r) => r && r.role === role).map((r) => idOf(r.id)).filter(isOid))];
    if (!ids.length) continue;
    // eslint-disable-next-line no-await-in-loop
    const docs = await modelFor(role).find({ _id: { $in: ids } }).select(PROVIDER_POSITION_FIELDS).lean();
    for (const d of docs) out.set(`${role}:${String(d._id)}`, d);
  }
  return out;
}

/** Demandes (position seulement) en une lecture → Map id → { _id, location }. */
async function postDocsFor(ids, select = 'location') {
  const list = [...new Set((ids || []).map(idOf).filter(isOid))];
  const out = new Map();
  if (!list.length) return out;
  const Post = require('../models/Post');
  const docs = await Post.find({ _id: { $in: list } }).select(select).lean();
  for (const d of docs) out.set(String(d._id), d);
  return out;
}

/**
 * Pour un lecteur PRESTATAIRE (jeton sitter / walker) : fonction demande → distanceKm655 calculée avec SON profil.
 * Une seule lecture de son document par requête. Pour tout autre lecteur : null (le champ n'est pas posé).
 */
async function readerDistanceFn(req) {
  const role = String((req && req.user && req.user.role) || '').toLowerCase();
  const id = String((req && req.user && req.user.id) || '');
  if ((role !== 'sitter' && role !== 'walker') || !isOid(id)) return null;
  let me = null;
  try {
    me = await modelFor(role).findById(id).select(PROVIDER_POSITION_FIELDS).lean();
  } catch (_) { me = null; }
  return (post) => (me ? pairDistanceKm655(post, me) : null);
}

module.exports = {
  PROVIDER_POSITION_FIELDS,
  postPublicPoint,
  providerPublicLocation,
  providerPublicPoint,
  pairDistanceKm655,
  providerDocsFor,
  postDocsFor,
  readerDistanceFn,
};
